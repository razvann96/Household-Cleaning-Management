import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportFileName, saveExport } from "@/accountExport.js";

const NAME = "household-cleaning-export-2026-12-13.json";

// Defined on navigator for one test, then removed (jsdom has none of them).
function setNavigator(props) {
  for (const [key, value] of Object.entries(props)) {
    Object.defineProperty(navigator, key, { value, configurable: true });
  }
}

const domError = (name) => Object.assign(new Error(name), { name });

describe("accountExport", () => {
  afterEach(() => {
    vi.useRealTimers();
    for (const key of ["standalone", "canShare", "share"]) {
      delete navigator[key];
    }
  });

  it("takes the API's file name, else builds one from the local date", () => {
    expect(exportFileName(`attachment; filename="${NAME}"`)).toBe(NAME);
    // Unquoted, as Express sends it; a different day than `today`, so not the fallback.
    expect(
      exportFileName(
        "attachment; filename=household-cleaning-export-2026-12-12.json",
        new Date(2026, 11, 13),
      ),
    ).toBe("household-cleaning-export-2026-12-12.json");
    expect(exportFileName(null, new Date(2027, 0, 5))).toBe(
      "household-cleaning-export-2027-01-05.json",
    );
  });

  describe("download link", () => {
    beforeEach(() => {
      // Assigned, not stubbed: vi.unstubAllGlobals would also drop vitest.setup.js's stubs.
      URL.createObjectURL = vi.fn(() => "blob:export");
      URL.revokeObjectURL = vi.fn();
    });

    afterEach(() => {
      delete URL.createObjectURL;
      delete URL.revokeObjectURL;
    });

    it("clicks an <a download> with the name and the blob URL, and revokes the URL later", async () => {
      vi.useFakeTimers();
      const blob = new Blob(["{}"], { type: "application/json" });
      let clicked;
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(function () {
          clicked = { href: this.href, download: this.download };
        });

      await expect(saveExport(blob, NAME)).resolves.toEqual({
        result: "saved",
      });

      expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
      expect(clicked).toEqual({ href: "blob:export", download: NAME });
      expect(document.querySelector("a[download]")).toBeNull();
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      vi.runAllTimers();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:export");
      click.mockRestore();
    });
  });

  describe("iOS home-screen app", () => {
    it("shares one file with the name; a closed sheet is cancelled, a lost tap asks for a new one", async () => {
      const share = vi.fn().mockResolvedValue();
      setNavigator({ standalone: true, canShare: () => true, share });
      const blob = new Blob(["{}"], { type: "application/json" });

      await expect(saveExport(blob, NAME)).resolves.toEqual({
        result: "saved",
      });
      const { files } = share.mock.calls[0][0];
      expect(files).toHaveLength(1);
      expect(files[0].name).toBe(NAME);

      share.mockRejectedValueOnce(domError("AbortError"));
      await expect(saveExport(blob, NAME)).resolves.toEqual({
        result: "cancelled",
      });

      share.mockRejectedValueOnce(domError("NotAllowedError"));
      const later = await saveExport(blob, NAME);
      expect(later.result).toBe("tap");
      expect(later.file.name).toBe(NAME);
    });
  });
});

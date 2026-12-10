import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, put } from "@/api/http.js";
import {
  fitWithin,
  photoFailure,
  shrinkPhoto,
  uploadPhoto,
} from "../photos.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  put: vi.fn(),
}));

// jsdom decodes and draws nothing: the bitmap, the 2D context and the encoder are stubbed.
let bitmap;
let context;
let canvases;
beforeEach(() => {
  bitmap = { width: 4000, height: 3000, close: vi.fn() };
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => bitmap),
  );
  context = { fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: "" };
  canvases = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    function () {
      canvases.push(this);
      return context;
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (resolve) => resolve(new Blob(["jpeg"], { type: "image/jpeg" })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  put.mockReset();
});

describe("fitWithin", () => {
  it("scales a large image to 1600 px on its longest side and keeps a small one", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe("shrinkPhoto and uploadPhoto", () => {
  it("draws the image on a 1600×1200 canvas, encodes JPEG at 0.8 and uploads it to the photo path", async () => {
    const answer = { id: "wipe--2026-12-08", photo: {} };
    put.mockResolvedValue(answer);
    const completion = { id: "wipe--2026-12-08", chore: { id: "wipe" } };

    const result = await uploadPhoto("h1", completion, new Blob(["x"]));

    const [canvas] = canvases;
    expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1600, 1200);
    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/jpeg",
      0.8,
    );
    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(put).toHaveBeenCalledOnce();
    const [path, blob] = put.mock.calls[0];
    expect(path).toBe(
      "/households/h1/chores/wipe/completions/wipe--2026-12-08/photo",
    );
    expect(blob.type).toBe("image/jpeg");
    expect(result).toBe(answer);
  });

  it("rejects a file that cannot be decoded, read as a read error; an upload failure keeps its reason", async () => {
    createImageBitmap.mockRejectedValue(
      new DOMException("bad", "InvalidStateError"),
    );

    const error = await shrinkPhoto(new Blob(["text"])).catch(
      (caught) => caught,
    );

    expect(error).toBeInstanceOf(DOMException);
    expect(photoFailure(error)).toEqual({
      type: "error",
      key: "photo.error.read",
    });
    expect(photoFailure(new ApiError(413, "too large"))).toEqual({
      type: "error",
      key: "photo.error.upload",
      reason: "errors.server",
    });
  });
});

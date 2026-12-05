import { describe, expect, it } from "vitest";
import { safeRedirect } from "../redirect.js";

describe("safeRedirect", () => {
  it("keeps an internal path", () => {
    expect(safeRedirect("/rooms")).toBe("/rooms");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    ["/a"],
    undefined,
  ])("replaces %j with /", (value) => {
    expect(safeRedirect(value)).toBe("/");
  });
});

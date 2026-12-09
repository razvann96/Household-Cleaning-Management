import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffImageType } from "../src/validation/photos.js";

const bytes = (...parts) =>
  Buffer.concat(
    parts.map((part) =>
      typeof part === "string"
        ? Buffer.from(part, "latin1")
        : Buffer.from(part),
    ),
  );

test("sniffImageType recognizes JPEG, PNG and WebP by their first bytes and rejects a GIF", () => {
  assert.equal(
    sniffImageType(bytes([0xff, 0xd8, 0xff, 0xe0], "x")),
    "image/jpeg",
  );
  assert.equal(
    sniffImageType(bytes([0x89], "PNG\r\n\x1a\n", "x")),
    "image/png",
  );
  assert.equal(
    sniffImageType(bytes("RIFF", [0x10, 0, 0, 0], "WEBPVP8 ")),
    "image/webp",
  );
  assert.equal(sniffImageType(bytes("GIF89a", [0, 0])), null);
  assert.equal(sniffImageType(bytes("RIFF")), null);
});

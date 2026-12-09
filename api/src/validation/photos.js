// The image types a completion photo may have, and its size limit (R3, R4).
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const ERROR = "Send a JPEG, PNG or WebP image";
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const startsWith = (buffer, bytes, offset = 0) =>
  buffer.length >= offset + bytes.length &&
  bytes.every((byte, index) => buffer[offset + index] === byte);
const ascii = (text) => [...text].map((char) => char.charCodeAt(0));

// The type the first bytes show, or null: the header alone could lie (R3).
export function sniffImageType(buffer) {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (startsWith(buffer, PNG_SIGNATURE)) {
    return "image/png";
  }
  if (
    startsWith(buffer, ascii("RIFF")) &&
    startsWith(buffer, ascii("WEBP"), 8)
  ) {
    return "image/webp";
  }
  return null;
}

// `declared` is req.is(PHOTO_TYPES): the matched type, or false. The body is a Buffer only when
// express.raw read it, that is when the header named one of PHOTO_TYPES.
export function parsePhoto(declared, body) {
  // An empty Buffer sniffs as null, so it fails too.
  if (
    !declared ||
    !Buffer.isBuffer(body) ||
    sniffImageType(body) !== declared
  ) {
    return { error: ERROR };
  }
  return { value: { contentType: declared, size: body.length } };
}

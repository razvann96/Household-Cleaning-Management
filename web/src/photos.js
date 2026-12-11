import { ApiError, del, getBlob, put } from "@/api/http.js";
import { failureMessage } from "@/apiErrors.js";

// A completion photo (D144–D148): shrunk and re-encoded in the browser, then sent through the API.
export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.8;
const PICKER_ID = "photo-picker";

// The size that fits within max × max, keeping the aspect ratio; never larger than the original.
export function fitWithin(width, height, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

// Always re-encodes, also when no scaling is needed: a new JPEG carries no EXIF data (a GPS location).
export async function shrinkPhoto(file) {
  // Rejects for a file the browser cannot decode (R4). The default orientation applies EXIF
  // rotation, so a phone photo stays upright; no options: older browsers reject unknown values.
  const bitmap = await createImageBitmap(file);
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = Object.assign(document.createElement("canvas"), size);
  try {
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff"; // transparent PNG areas become white, not black, in a JPEG
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
  } finally {
    bitmap.close();
  }
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );
  if (blob?.type !== "image/jpeg") {
    throw new Error("The photo could not be encoded as JPEG");
  }
  return blob;
}

// The device's picker: camera or file. Call it synchronously in the tap handler, before any
// await, so the tap's user activation opens it. The input is in the page: iOS Safari does not
// reliably open a detached one.
export function pickImage() {
  document.getElementById(PICKER_ID)?.remove(); // left by a pick whose browser sent no cancel
  const input = Object.assign(document.createElement("input"), {
    id: PICKER_ID,
    type: "file",
    accept: "image/*",
    hidden: true,
  });
  document.body.append(input);
  const picked = new Promise((resolve) => {
    input.addEventListener("change", () => resolve(input.files[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
  });
  input.click();
  return picked.finally(() => input.remove());
}

const photoPath = (householdId, completion) =>
  `/households/${householdId}/chores/${completion.chore.id}/completions/${completion.id}/photo`;

// Resolves with the updated completion.
export const uploadPhoto = async (householdId, completion, file) =>
  put(photoPath(householdId, completion), await shrinkPhoto(file));

export const loadPhoto = (householdId, completion) =>
  getBlob(photoPath(householdId, completion));

// Resolves with null: the API answers 204.
export const removePhoto = (householdId, completion) =>
  del(photoPath(householdId, completion));

// A photo belongs to a completion that was done (R1 of completion-photo-ui); one that already has
// a photo keeps its menu, so it can still be replaced or removed.
const PHOTO_STATUSES = ["done", "partial"];
export const canHavePhoto = (completion) =>
  Boolean(completion.photo) || PHOTO_STATUSES.includes(completion.status);

// An upload failure names its reason; a file that cannot be decoded or encoded has none (R4).
export const photoFailure = (error) =>
  error instanceof ApiError
    ? failureMessage("photo.error.upload", error)
    : { type: "error", key: "photo.error.read" };

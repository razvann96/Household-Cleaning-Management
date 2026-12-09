import { getBucket } from "./firestore.js";

// One object per completion at a fixed path with no extension, so a new upload overwrites the old
// one (R2). Both IDs passed the router's param checks (SEC-9); the path never leaves this module
// (API-9). The bucket is opened only inside the methods, so the API starts without one.
export function createPhotoStore(projectId, bucketName) {
  const file = (householdId, completionId) =>
    getBucket(projectId, bucketName).file(
      `households/${householdId}/completions/${completionId}/photo`,
    );

  return {
    // One request: the body is at most 5 MB, too small for a resumable upload.
    async save(householdId, completionId, buffer, contentType) {
      await file(householdId, completionId).save(buffer, {
        contentType,
        resumable: false,
      });
    },
    // The bytes, or null when the object does not exist.
    async read(householdId, completionId) {
      try {
        const [bytes] = await file(householdId, completionId).download();
        return bytes;
      } catch (error) {
        if (error.code === 404) {
          return null;
        }
        throw error;
      }
    },
    async remove(householdId, completionId) {
      await file(householdId, completionId).delete({ ignoreNotFound: true });
    },
  };
}

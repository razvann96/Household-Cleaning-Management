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
    // The bytes with the object's own content type, or null when the object does not exist. The
    // type comes from the object, not the completion, so a later PUT of another type between the
    // Firestore read and this one cannot mislabel the bytes (TD-completion-photo-F1).
    async read(householdId, completionId) {
      const target = file(householdId, completionId);
      try {
        const [[bytes], [metadata]] = await Promise.all([
          target.download(),
          target.getMetadata(),
        ]);
        return { bytes, contentType: metadata.contentType };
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
    // Every object of the household (account delete). The trailing slash keeps "abc" from also
    // matching "abcd"; no matching object is not an error.
    async removeHousehold(householdId) {
      await getBucket(projectId, bucketName).deleteFiles({
        prefix: `households/${householdId}/`,
      });
    },
  };
}

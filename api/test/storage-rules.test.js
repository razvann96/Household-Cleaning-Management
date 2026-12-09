import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  assertFails,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { getBytes, ref, uploadBytes } from "firebase/storage";

// The browser's view of the bucket: storage.rules as the emulator (FIREBASE_STORAGE_EMULATOR_HOST)
// applies them. Only the API, through the Admin SDK, touches photos (R11).
const path = `households/storage-rules-${randomUUID()}/completions/c1--2026-12-07/photo`;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-household-cleaning",
    storage: {
      rules: readFileSync(
        new URL("../../storage.rules", import.meta.url),
        "utf8",
      ),
    },
  });
  // Its own object (TEST-4); never clearStorage(): other test files share the emulator.
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await uploadBytes(ref(context.storage(), path), JPEG, {
      contentType: "image/jpeg",
    });
  });
});

after(() => testEnv.cleanup());

test("storage.rules deny a signed-in browser every read and write of a photo", async () => {
  const storage = testEnv
    .authenticatedContext("storage-rules-member")
    .storage();

  await assertFails(getBytes(ref(storage, path)));
  await assertFails(
    uploadBytes(ref(storage, path), JPEG, { contentType: "image/jpeg" }),
  );
});

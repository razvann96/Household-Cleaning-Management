import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// A browser request: the REST API of the emulator, without an Authorization header.
const documentUrl = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-household-cleaning/databases/(default)/documents/test-firestore-rules/${randomUUID()}`;

test("firestore.rules deny a browser read and write of any document with 403", async () => {
  const read = await fetch(documentUrl);
  const write = await fetch(documentUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: { title: { stringValue: "Descale the kettle" } },
    }),
  });

  assert.equal(read.status, 403);
  assert.equal(write.status, 403);
});

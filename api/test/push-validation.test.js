import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSubscriptionBody } from "../src/validation/push.js";

const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
const P256DH = b64([0x04, ...Array(64).fill(7)]);
const AUTH = b64(Array(16).fill(9));
const KEYS = { p256dh: P256DH, auth: AUTH };
const FCM = "https://fcm.googleapis.com/fcm/send/abc";

test("parseSubscriptionBody accepts the endpoints of FCM, Mozilla, Apple and WNS", () => {
  for (const endpoint of [
    FCM,
    "https://updates.push.services.mozilla.com/wpush/v2/gAAAAABk",
    "https://web.push.apple.com/QGuQyavXutnMH",
    "https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB",
  ]) {
    assert.deepEqual(
      parseSubscriptionBody({ endpoint, keys: KEYS, expirationTime: null }),
      { value: { endpoint, keys: KEYS } },
      endpoint,
    );
  }
});

// One case per bypass class (R4).
test("parseSubscriptionBody rejects endpoints outside the push-service allow-list", () => {
  for (const endpoint of [
    "not a url",
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:443/fcm/send/abc",
    "https://fcm.googleapis.com:8443/fcm/send/abc",
    "https://user@fcm.googleapis.com/fcm/send/abc",
    "https://evil.example/?x=fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.example/fcm/send/abc",
    "https://evilpush.apple.com/abc",
    `${FCM}/${"a".repeat(2049 - FCM.length - 1)}`,
  ]) {
    const result = parseSubscriptionBody({ endpoint, keys: KEYS });
    assert.deepEqual(Object.keys(result.fields ?? {}), ["endpoint"], endpoint);
    assert.ok(!result.fields.endpoint.includes(endpoint));
  }
});

test("parseSubscriptionBody rejects keys that are not unpadded base64url of the right sizes", () => {
  const cases = {
    "padded auth": { p256dh: P256DH, auth: `${AUTH}==` },
    "standard base64": { p256dh: P256DH.replace(/^./, "+"), auth: AUTH },
    "64-byte p256dh": { p256dh: b64([0x04, ...Array(63).fill(7)]), auth: AUTH },
    "p256dh not 0x04": {
      p256dh: b64([0x03, ...Array(64).fill(7)]),
      auth: AUTH,
    },
    "15-byte auth": { p256dh: P256DH, auth: b64(Array(15).fill(9)) },
    "missing auth": { p256dh: P256DH },
    "extra field": { ...KEYS, extra: "x" },
    "an array": [P256DH, AUTH],
  };
  for (const [name, keys] of Object.entries(cases)) {
    const result = parseSubscriptionBody({ endpoint: FCM, keys });
    assert.deepEqual(Object.keys(result.fields ?? {}), ["keys"], name);
  }
});

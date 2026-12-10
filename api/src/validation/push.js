// The body of a browser push subscription (PushSubscription.toJSON()) and its document ID (API-5,
// SEC-9). The endpoint is a capability URL that the server later calls: only known push services
// are accepted (SSRF), and no message echoes it (SEC-10).
import { createHash } from "node:crypto";
import { collect } from "./households.js";

const MAX_ENDPOINT_LENGTH = 2048;
const PUSH_HOSTS = ["fcm.googleapis.com"];
// The leading dot keeps lookalikes such as evilpush.apple.com out.
const PUSH_HOST_SUFFIXES = [
  ".push.services.mozilla.com",
  ".push.apple.com",
  ".notify.windows.com",
];
// Unpadded base64url: Buffer.from silently accepts padding, "+/" and junk, so the pattern runs first.
const P256DH_PATTERN = /^[A-Za-z0-9_-]{87}$/;
const AUTH_PATTERN = /^[A-Za-z0-9_-]{22}$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{43}$/;
// An uncompressed P-256 point: 0x04, then 32 bytes of x and 32 of y.
const P256DH_BYTES = 65;
const UNCOMPRESSED_POINT = 0x04;
const AUTH_BYTES = 16;

// Parsed with WHATWG URL, as web-push does; href === endpoint rejects any form the parser would
// rewrite (an explicit :443, upper-case host, dot segments), so what is checked is what is sent and hashed.
function checkEndpoint(endpoint) {
  const error = "Give the https URL of a known push service";
  if (typeof endpoint !== "string" || endpoint.length > MAX_ENDPOINT_LENGTH) {
    return { error };
  }
  // URL.canParse, not URL.parse: engines allow Node 22.0, which lacks URL.parse.
  const url = URL.canParse(endpoint) ? new URL(endpoint) : null;
  const valid =
    url !== null &&
    url.href === endpoint &&
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    (PUSH_HOSTS.includes(url.hostname) ||
      PUSH_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix)));
  return valid ? { value: endpoint } : { error };
}

function isP256dh(value) {
  if (typeof value !== "string" || !P256DH_PATTERN.test(value)) {
    return false;
  }
  const bytes = Buffer.from(value, "base64url");
  return bytes.length === P256DH_BYTES && bytes[0] === UNCOMPRESSED_POINT;
}

function isAuth(value) {
  return (
    typeof value === "string" &&
    AUTH_PATTERN.test(value) &&
    Buffer.from(value, "base64url").length === AUTH_BYTES
  );
}

// Strict: exactly p256dh and auth, so nothing unchecked is stored.
function checkKeys(keys) {
  const error =
    "Give keys with only p256dh (65 bytes) and auth (16 bytes), in unpadded base64url";
  const valid =
    typeof keys === "object" &&
    keys !== null &&
    !Array.isArray(keys) &&
    Object.keys(keys).length === 2 &&
    isP256dh(keys.p256dh) &&
    isAuth(keys.auth);
  return valid
    ? { value: { p256dh: keys.p256dh, auth: keys.auth } }
    : { error };
}

// Other top-level fields, such as expirationTime from toJSON(), are ignored.
export function parseSubscriptionBody(body) {
  const { endpoint, keys } = body ?? {};
  return collect({
    endpoint: checkEndpoint(endpoint),
    keys: checkKeys(keys),
  });
}

// The document ID: the endpoint itself never appears in a URL, a response or a log line.
export function subscriptionId(endpoint) {
  return createHash("sha256").update(endpoint).digest("base64url");
}

// A path value such as "__x__" or ".." would make Firestore throw (500), so it never reaches it.
export function isSubscriptionId(id) {
  return typeof id === "string" && ID_PATTERN.test(id);
}

const DEFAULT_PORT = 3000;

const VAPID_NAMES = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"];
const VAPID_LIST = "VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT";

export function loadConfig(env) {
  const firebaseProjectId = parseOptional(env.FIREBASE_PROJECT_ID);
  const push = parsePush(env);
  const digestScheduler = parseDigestScheduler(env.DIGEST_SCHEDULER);
  if (digestScheduler && push === null) {
    throw new Error(`DIGEST_SCHEDULER=on needs ${VAPID_LIST}`);
  }
  // Otherwise every run would fail on the database and log each minute.
  if (digestScheduler && firebaseProjectId === null) {
    throw new Error("DIGEST_SCHEDULER=on needs FIREBASE_PROJECT_ID");
  }
  return Object.freeze({
    port: parsePort(env.PORT),
    firebaseProjectId,
    storageBucket: parseOptional(env.FIREBASE_STORAGE_BUCKET),
    push,
    digestScheduler,
  });
}

function parsePort(value) {
  // `PORT=` in .env gives an empty string, which Number() would turn into 0.
  if (value === undefined || value === "") {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer from 1 to 65535, got "${value}"`);
  }
  return port;
}

// Optional, so the API starts without Firebase; Firebase itself validates the project ID and the
// bucket name.
function parseOptional(value) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

// The VAPID details of web push: all three or none; web-push validates the values at start-up.
function parsePush(env) {
  const [publicKey, privateKey, subject] = VAPID_NAMES.map((name) =>
    parseOptional(env[name]),
  );
  const set = [publicKey, privateKey, subject].filter(
    (value) => value !== null,
  );
  if (set.length === 0) {
    return null;
  }
  if (set.length < VAPID_NAMES.length) {
    throw new Error(`Set all of ${VAPID_LIST} or none of them`);
  }
  return Object.freeze({ publicKey, privateKey, subject });
}

function parseDigestScheduler(value) {
  const trimmed = parseOptional(value);
  if (trimmed === null || trimmed === "off") {
    return false;
  }
  if (trimmed === "on") {
    return true;
  }
  throw new Error(`DIGEST_SCHEDULER must be on or off, got "${value}"`);
}

const DEFAULT_PORT = 3000;

export function loadConfig(env) {
  return Object.freeze({
    port: parsePort(env.PORT),
    firebaseProjectId: parseOptional(env.FIREBASE_PROJECT_ID),
    storageBucket: parseOptional(env.FIREBASE_STORAGE_BUCKET),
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

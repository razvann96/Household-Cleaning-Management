import { describe, expect, it } from "vitest";
import { emulatorUrl, firestoreEmulator } from "../firebase.js";

describe("emulatorUrl", () => {
  it.each([
    [
      "development with a host",
      { DEV: true, VITE_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" },
      "http://127.0.0.1:9099",
    ],
    [
      "a production build with a host",
      { DEV: false, VITE_FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" },
      null,
    ],
    [
      "development with a blank host",
      { DEV: true, VITE_FIREBASE_AUTH_EMULATOR_HOST: "  " },
      null,
    ],
  ])("in %s gives %s", (_, env, expected) => {
    expect(emulatorUrl(env)).toBe(expected);
  });
});

describe("firestoreEmulator", () => {
  it.each([
    [
      "development with a host",
      { DEV: true, VITE_FIRESTORE_EMULATOR_HOST: " 127.0.0.1:8080 " },
      { host: "127.0.0.1", port: 8080 },
    ],
    [
      "a production build with a host",
      { DEV: false, VITE_FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" },
      null,
    ],
    [
      "development with a blank host",
      { DEV: true, VITE_FIRESTORE_EMULATOR_HOST: "  " },
      null,
    ],
  ])("in %s gives %o", (_, env, expected) => {
    expect(firestoreEmulator(env)).toEqual(expected);
  });
});

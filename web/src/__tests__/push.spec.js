import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, post } from "@/api/http.js";
import {
  disablePush,
  enablePush,
  forgetThisDevice,
  subscriptionIdOf,
} from "../push.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc:def-123";
const KEYS = { p256dh: "p256dh-key", auth: "auth-key" };
const PUBLIC_KEY = "BAEC_-8"; // base64url without padding: 4, 1, 2, 255, 239
const expectedId = createHash("sha256").update(ENDPOINT).digest("base64url");

function fakeSubscription() {
  return {
    endpoint: ENDPOINT,
    toJSON: () => ({ endpoint: ENDPOINT, keys: KEYS }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  };
}

// jsdom has no Push API: the browser objects are added per test and removed after it.
function fakeBrowser({ permission = "granted", subscription = null } = {}) {
  const pushManager = {
    subscribe: vi.fn().mockResolvedValue(fakeSubscription()),
    getSubscription: vi.fn().mockResolvedValue(subscription),
  };
  const registration = { pushManager };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      ready: Promise.resolve(registration),
      getRegistration: vi.fn().mockResolvedValue(registration),
    },
  });
  window.PushManager = class {};
  window.Notification = {
    requestPermission: vi.fn().mockResolvedValue(permission),
  };
  return pushManager;
}

describe("push", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    delete navigator.serviceWorker;
    delete window.PushManager;
    delete window.Notification;
  });

  it("subscriptionIdOf gives the API's ID: base64url SHA-256 of the endpoint", async () => {
    expect(await subscriptionIdOf(ENDPOINT)).toBe(expectedId);
  });

  it("enablePush asks permission, subscribes with the server key and saves the subscription", async () => {
    const pushManager = fakeBrowser();
    get.mockResolvedValue({ publicKey: PUBLIC_KEY });

    const answer = await enablePush();

    expect(get).toHaveBeenCalledWith("/push/public-key");
    const options = pushManager.subscribe.mock.calls[0][0];
    expect(options.userVisibleOnly).toBe(true);
    expect(options.applicationServerKey).toBeInstanceOf(Uint8Array);
    expect([...options.applicationServerKey]).toEqual([4, 1, 2, 255, 239]);
    expect(post).toHaveBeenCalledWith("/me/push-subscriptions", {
      endpoint: ENDPOINT,
      keys: KEYS,
    });
    expect(answer.result).toBe("on");
    expect(answer.subscription.endpoint).toBe(ENDPOINT);
  });

  it("enablePush leaves no browser subscription when the save fails", async () => {
    const pushManager = fakeBrowser();
    const subscription = fakeSubscription();
    pushManager.subscribe.mockResolvedValue(subscription);
    get.mockResolvedValue({ publicKey: PUBLIC_KEY });
    post.mockRejectedValue(new ApiError(500, "boom"));

    expect(await enablePush()).toEqual({ result: "failed" });
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it("enablePush gives unavailable without a server key, and denied without fetching it", async () => {
    const pushManager = fakeBrowser();
    get.mockRejectedValue(new ApiError(503, "push not configured"));
    expect(await enablePush()).toEqual({ result: "unavailable" });
    expect(pushManager.subscribe).not.toHaveBeenCalled();

    get.mockClear();
    Notification.requestPermission.mockResolvedValue("denied");
    expect(await enablePush()).toEqual({ result: "denied" });
    expect(get).not.toHaveBeenCalled();
  });

  it("disablePush deletes the server copy by its ID, then unsubscribes; a 404 counts as removed", async () => {
    const subscription = fakeSubscription();
    await disablePush(subscription);
    expect(del).toHaveBeenCalledWith(`/me/push-subscriptions/${expectedId}`);
    expect(del.mock.invocationCallOrder[0]).toBeLessThan(
      subscription.unsubscribe.mock.invocationCallOrder[0],
    );

    const gone = fakeSubscription();
    del.mockRejectedValue(new ApiError(404, "not found"));
    await disablePush(gone);
    expect(gone.unsubscribe).toHaveBeenCalled();
  });

  it("forgetThisDevice unsubscribes and resolves even when the DELETE fails", async () => {
    const subscription = fakeSubscription();
    fakeBrowser({ subscription });
    del.mockRejectedValue(new ApiError(0, "network"));

    await expect(forgetThisDevice()).resolves.toBeUndefined();

    expect(del).toHaveBeenCalledWith(`/me/push-subscriptions/${expectedId}`);
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });
});

// The only module that calls the API (VUE-3). The base path is fixed: the dev server
// proxies it, so the API needs no CORS (SEC-8).
// The store is never imported here: it imports `put`, and a cycle would follow.
import { getAppAuth } from "@/firebase.js";

const BASE_URL = "/api";

// Messages are for developers; pages show translated text instead (VUE-5).
export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0: no response (network failure)
    this.fields = fields;
  }
}

const errorListeners = new Set();

// App-level reactions to an error answer (removed-member-redirect): listeners, not store imports,
// keep this module free of cycles. Called before the caller gets the error, which they never change
// or delay; a network failure (status 0) is not passed on. Returns the unsubscribe function.
export function onApiError(listener) {
  errorListeners.add(listener);
  return () => errorListeners.delete(listener);
}

// null for an empty, non-JSON or malformed body: the dev proxy answers a stopped API
// with an error status and no JSON body, and the caller must still get an ApiError.
async function readJson(response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (response.status === 204 || !contentType.includes("application/json")) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// The ok response, or an ApiError. An error answer is JSON, also for a request that expects
// bytes, so every caller gets the same error type (API-4).
async function send(method, path, { headers, body }) {
  const init = { method, headers };
  if (body !== undefined) {
    init.body = body;
  }

  let response;
  try {
    // A fresh token per request; the SDK caches and refreshes it, so it is never stored here (SEC-3).
    // Inside the try: a token failure is reported like a network failure.
    const current = getAppAuth().currentUser;
    if (current) {
      init.headers.Authorization = `Bearer ${await current.getIdToken()}`;
    }
    response = await fetch(`${BASE_URL}${path}`, init);
  } catch (error) {
    throw new ApiError(0, `Network request failed: ${error.message}`);
  }

  if (!response.ok) {
    const payload = await readJson(response);
    // Only a 400 names invalid fields (API-4).
    const fields = response.status === 400 ? (payload?.fields ?? {}) : {};
    const error = new ApiError(
      response.status,
      payload?.error ?? `Request failed with status ${response.status}`,
      fields,
    );
    errorListeners.forEach((listener) => listener(error, path));
    throw error;
  }
  return response;
}

export async function request(method, path, body) {
  const headers = { Accept: "application/json" };
  let payload;
  if (body instanceof Blob) {
    headers["Content-Type"] = body.type; // a photo: the raw bytes (D144)
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  return readJson(await send(method, path, { headers, body: payload }));
}

export const get = (path) => request("GET", path);
export const post = (path, body) => request("POST", path, body);
export const put = (path, body) => request("PUT", path, body);
export const patch = (path, body) => request("PATCH", path, body);
// `delete` is a reserved word. A 204 resolves to null.
export const del = (path) => request("DELETE", path);
// A photo's bytes (D145); the caller makes and revokes the blob URL.
export const getBlob = async (path) =>
  (await send("GET", path, { headers: {} })).blob();
// A download: the bytes as sent and the Content-Disposition header, for the file name (same
// origin, so the header is readable: SEC-8). An error answer is still an ApiError (API-4).
export const getFile = async (path) => {
  const response = await send("GET", path, {
    headers: { Accept: "application/json" },
  });
  return {
    blob: await response.blob(),
    disposition: response.headers.get("content-disposition"),
  };
};

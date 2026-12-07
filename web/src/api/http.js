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

export async function request(method, path, body) {
  const init = { method, headers: { Accept: "application/json" } };
  if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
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

  const payload = await readJson(response);
  if (!response.ok) {
    // Only a 400 names invalid fields (API-4).
    const fields = response.status === 400 ? (payload?.fields ?? {}) : {};
    throw new ApiError(
      response.status,
      payload?.error ?? `Request failed with status ${response.status}`,
      fields,
    );
  }
  return payload;
}

export const get = (path) => request("GET", path);
export const post = (path, body) => request("POST", path, body);
export const put = (path, body) => request("PUT", path, body);
export const patch = (path, body) => request("PATCH", path, body);
// `delete` is a reserved word. A 204 resolves to null.
export const del = (path) => request("DELETE", path);

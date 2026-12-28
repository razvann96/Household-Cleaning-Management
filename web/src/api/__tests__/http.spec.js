import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  del,
  getBlob,
  onApiError,
  patch,
  put,
  request,
} from "../http.js";

// No real Firebase (TEST-5): each test sets the signed-in user, or none.
const fakeAuth = { currentUser: null };
vi.mock("@/firebase.js", () => ({ getAppAuth: () => fakeAuth }));

function stubFetch(implementation) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    fakeAuth.currentUser = null;
  });

  it("sends the body as JSON under /api and returns the parsed response", async () => {
    const fetchMock = stubFetch(async () =>
      Response.json({ id: "t1", name: "x" }, { status: 201 }),
    );

    const result = await request("POST", "/things", { name: "x" });

    expect(result).toEqual({ id: "t1", name: "x" });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/things");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ name: "x" });
  });

  it("rejects an error response with an ApiError carrying the API's status and message", async () => {
    stubFetch(async () =>
      Response.json(
        { error: "Route GET /api/x does not exist" },
        { status: 404 },
      ),
    );

    const error = await request("GET", "/x").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.message).toBe("Route GET /api/x does not exist");
    expect(error.fields).toEqual({});
  });

  it("rejects a network failure with an ApiError of status 0", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });

    const error = await request("GET", "/health").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
  });

  it("sends the ID token of a signed-in user, and no Authorization header when signed out", async () => {
    const fetchMock = stubFetch(async () => Response.json({}));

    fakeAuth.currentUser = { getIdToken: async () => "tok" };
    await request("GET", "/me");
    fakeAuth.currentUser = null;
    await request("GET", "/health");

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(fetchMock.mock.calls[1][1].headers).not.toHaveProperty(
      "Authorization",
    );
  });

  it("rejects with an ApiError of status 0 when the ID token cannot be read", async () => {
    const fetchMock = stubFetch(async () => Response.json({}));
    fakeAuth.currentUser = {
      getIdToken: async () => {
        throw new Error("auth/network-request-failed");
      },
    };

    const error = await request("GET", "/me").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("patch sends PATCH with a JSON body and del sends DELETE, resolving null on a 204", async () => {
    const fetchMock = stubFetch(async (url, init) =>
      init.method === "DELETE"
        ? new Response(null, { status: 204 })
        : Response.json({ id: "r1", name: "Living" }),
    );

    const patched = await patch("/rooms/r1", { name: "Living" });
    const deleted = await del("/rooms/r1?cascade=true");

    expect(patched).toEqual({ id: "r1", name: "Living" });
    expect(fetchMock.mock.calls[0][1].method).toBe("PATCH");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: "Living",
    });
    expect(deleted).toBeNull();
    expect(fetchMock.mock.calls[1][0]).toBe("/api/rooms/r1?cascade=true");
    expect(fetchMock.mock.calls[1][1].method).toBe("DELETE");
    expect(fetchMock.mock.calls[1][1]).not.toHaveProperty("body");
  });
});

describe("photo bytes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    fakeAuth.currentUser = null;
  });

  it("put sends a Blob unchanged with its own type and the token", async () => {
    const fetchMock = stubFetch(async () => Response.json({ id: "c1" }));
    fakeAuth.currentUser = { getIdToken: async () => "tok" };
    const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], {
      type: "image/jpeg",
    });

    const result = await put("/things/c1/photo", photo);

    expect(result).toEqual({ id: "c1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/things/c1/photo");
    expect(init.method).toBe("PUT");
    expect(init.body).toBe(photo);
    expect(init.headers["Content-Type"]).toBe("image/jpeg");
    expect(init.headers.Authorization).toBe("Bearer tok");
  });

  it("getBlob resolves the bytes as a Blob and turns a JSON 404 into an ApiError", async () => {
    stubFetch(async (url) =>
      url.endsWith("/missing")
        ? Response.json({ error: "Photo not found" }, { status: 404 })
        : new Response(new Uint8Array([1, 2, 3]), {
            headers: { "Content-Type": "image/png" },
          }),
    );

    const blob = await getBlob("/photo");
    const error = await getBlob("/missing").catch((caught) => caught);

    expect(blob.type).toBe("image/png");
    expect(blob.size).toBe(3);
    expect(Array.from(new Uint8Array(await blob.arrayBuffer()))).toEqual([
      1, 2, 3,
    ]);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.message).toBe("Photo not found");
  });

  it("passes an error answer and its path to a listener, then rejects with the same error; not after the unsubscribe", async () => {
    stubFetch(async () =>
      Response.json({ error: "Not a member" }, { status: 403 }),
    );
    const listener = vi.fn();
    const unsubscribe = onApiError(listener);

    const error = await request("GET", "/households/h1").catch((c) => c);
    unsubscribe();
    await request("GET", "/households/h1").catch(() => {});

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(403);
    expect(listener).toHaveBeenCalledExactlyOnceWith(error, "/households/h1");
  });
});

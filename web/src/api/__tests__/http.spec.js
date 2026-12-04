import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, request } from "../http.js";

function stubFetch(implementation) {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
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
});

import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/http.js";
import { REASONS, reasonOf } from "@/apiErrors.js";
import en from "@/i18n/locales/errors/en.json";
import ro from "@/i18n/locales/errors/ro.json";

describe("apiErrors", () => {
  it.each(REASONS)("has a Romanian and an English sentence for %s", (name) => {
    expect(ro.errors[name]).toMatch(/\S/);
    expect(en.errors[name]).toMatch(/\S/);
  });

  it.each([
    [new ApiError(0, "Network request failed"), "errors.network"],
    [new ApiError(400, "Invalid"), "errors.invalid"],
    [new ApiError(401, "Unauthorized"), "errors.session"],
    [new ApiError(403, "Forbidden"), "errors.forbidden"],
    [new ApiError(404, "Not found"), "errors.notFound"],
    [new ApiError(409, "Conflict"), "errors.conflict"],
    [new ApiError(500, "internal secret detail"), "errors.server"],
    [new ApiError(418, "Teapot"), "errors.server"],
    [new Error("Some deletes failed"), "errors.server"],
  ])("gives the reason of %s as %s", (failure, reason) => {
    expect(reasonOf(failure)).toBe(reason);
  });
});

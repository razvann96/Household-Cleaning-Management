import { ApiError } from "@/api/http.js";

// The API's own text is developer text (VUE-5): only the status says why a request failed.
// A Map, not an object, so no inherited key can match a status.
const BY_STATUS = new Map([
  [0, "network"],
  [400, "invalid"],
  [401, "session"],
  [403, "forbidden"],
  [404, "notFound"],
  [409, "conflict"],
]);
export const REASONS = [...BY_STATUS.values(), "server"];

// null (a store failure without an ApiError), 5xx and any other status read as a server problem.
export const reasonOfStatus = (status) =>
  `errors.${BY_STATUS.get(status) ?? "server"}`;

export const reasonOf = (failure) =>
  reasonOfStatus(failure instanceof ApiError ? failure.status : null);

// What a page or dialog shows: its own sentence, then the reason.
export const failureMessage = (key, failure) => ({
  type: "error",
  key,
  reason: reasonOf(failure),
});

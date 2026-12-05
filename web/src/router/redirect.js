// Only an internal path: "//host" and "/\host" are protocol-relative URLs in browsers (R7).
export function safeRedirect(value) {
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\")
    ? value
    : "/";
}

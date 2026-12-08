import { createHash, randomBytes } from "node:crypto";

export const INVITE_DAYS = 7;
// 32 bytes in base64url, without padding (R2).
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");

// 256 bits from the CSPRNG; only the hash is stored, so a database read never yields a working link.
export function createToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

// The token is a secret in the path; the request log must not contain it (SEC-10).
// Case-insensitive, like Express routing: /API/Invites/<token> reaches the router too.
export const redactInviteUrl = (url) =>
  url.replace(/^(\/api\/invites\/)[^/?#]+/i, "$1:token");

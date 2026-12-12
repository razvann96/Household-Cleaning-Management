import { getAuthClient, ID_PATTERN } from "../db/firestore.js";

const BEARER = /^Bearer (\S+)$/;

// A factory, so getAuthClient runs only on a request that carries a token (D20).
// Answers 401 itself and never logs the token or the header (SEC-4, SEC-10).
export function authenticate({ projectId }) {
  return async (req, res, next) => {
    const token = BEARER.exec(req.get("Authorization") ?? "")?.[1];
    if (!token) {
      return res.status(401).json({ error: "Authentication required" });
    }
    let decoded;
    try {
      decoded = await getAuthClient(projectId).verifyIdToken(token);
    } catch (error) {
      if (!error.code?.startsWith("auth/")) {
        throw error; // configuration or network: 500
      }
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    // The uid becomes a document ID; a custom-token uid could contain "/" (SEC-9).
    if (!ID_PATTERN.test(decoded.uid)) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: decoded.name ?? null,
      authTime: decoded.auth_time, // seconds; for the recent sign-in check of DELETE /api/me
    };
    next();
  };
}

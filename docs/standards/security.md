# Security standards

Scope: authentication, authorization, secrets and HTTP security. Rule IDs (`SEC-<n>`) are cited in plans, critiques and reviews. The rules come from the PWCC course: [Authentication and authorization](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/backend-in-javascript/autentificare), [Node.js](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/backend-in-javascript/nodejs) ("Variabilele de mediu") and [Securing the database](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/firebase/securizarea-bazei-de-date).

## SEC-1. Users sign in with Firebase Authentication

The web app signs users in with Google through the Firebase Authentication SDK (`signInWithPopup` with a `GoogleAuthProvider`). The app stores no passwords; an e-mail and password sign-in, if one is added, also goes through Firebase Authentication.

## SEC-2. The API verifies the Firebase ID token

Every protected request carries the user's ID token. The API verifies it with the Admin SDK and takes the user's identity only from the verified token, never from the body, the query or the path.

```javascript
const decoded = await getAuth().verifyIdToken(token); // rejects a missing, expired or forged token
req.user = { uid: decoded.uid, email: decoded.email, name: decoded.name };
```

## SEC-3. The web app gets its tokens from the Firebase SDK

The API client asks the SDK for the current token before each request (`await auth.currentUser.getIdToken()`, which renews it when it expires) and never stores tokens itself, in `localStorage` or elsewhere. Signing out calls `signOut(auth)`.

## SEC-4. Authentication in a middleware

The token arrives in `Authorization: Bearer <token>`. An `authenticate` middleware verifies it (`SEC-2`) and stores the user in `req.user`. A missing, invalid or expired token gets 401.

## SEC-5. Authorization after authentication

Authorization rules run after `authenticate` and answer 403 when the user is known but not allowed. A user reads and changes only the data of the households they belong to (`requireMember`); some changes need the owner's role, checked by a middleware factory, `requireRole("owner")`.

## SEC-6. Secrets come from the environment

The path of the service-account key comes from `GOOGLE_APPLICATION_CREDENTIALS`, in development from `api/.env` (`node --env-file=.env`); the key file itself stays outside the repository. `.env` files and key files are in `.gitignore`. The Firebase web configuration in `web/.env.local` only identifies the project and is not a secret: authentication and the security rules protect the data.

## SEC-7. Security headers

`helmet()` on every API response.

## SEC-8. No cross-origin calls

The web app calls the API on its own origin: through the Vite proxy in development and through a rewrite of `/api` on the hosting in production, so the API needs no CORS. If another origin is ever needed, it is named explicitly with `cors({ origin })`.

## SEC-9. Input is checked against what is allowed

Validation accepts known-good shapes (allow-lists, lengths, formats) instead of removing "dangerous" characters. Never trust a value only because the client checked it.

## SEC-10. No secrets in logs; dependencies checked

Logs never contain passwords, tokens or keys. `npm audit` runs before a release.

## SEC-11. The server enforces authorization for Firestore

The Admin SDK bypasses Firestore security rules, so every authorization check stays in the server code. The service account key never reaches a commit or a browser. The rules in `firestore.rules` deny every read and write from browsers; if real-time updates are added, they allow only the reads the web app needs, for authenticated members of the household.

## SEC-12. The web app never writes to Firestore

The web app changes data only through the API. It uses the Firebase SDK for Authentication and, at most, for the read-only listeners of `SEC-11`. A web app that writes to Firestore or contains the service-account key breaks the architecture the course requires.

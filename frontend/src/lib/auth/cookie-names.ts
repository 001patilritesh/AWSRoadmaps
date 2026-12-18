/**
 * Session cookie names, shared by `src/proxy.ts` and the BFF route handlers.
 *
 * Production uses cookie prefixes so browsers enforce the attributes:
 * `__Host-` = Secure + Path=/ + no Domain; `__Secure-` = Secure (the refresh cookie needs its own path).
 */

const IS_PRODUCTION = process.env.NODE_ENV === "production";

/** Short-lived access token (JWT), sent only to Next.js and forwarded as a Bearer header. */
export const ACCESS_COOKIE = IS_PRODUCTION ? "__Host-awr_at" : "awr_at";

/** Opaque refresh token; scoped to `/api/auth` so ordinary requests never carry it. */
export const REFRESH_COOKIE = IS_PRODUCTION ? "__Secure-awr_rt" : "awr_rt";
export const REFRESH_COOKIE_PATH = "/api/auth";

/**
 * Non-secret hint ("a refresh token probably exists"), visible on every path so the proxy can let
 * a page load after the access cookie expired; the client then refreshes. Holds no credential.
 */
export const SESSION_HINT_COOKIE = IS_PRODUCTION ? "__Host-awr_s" : "awr_s";

export const COOKIE_SECURE = IS_PRODUCTION;

import type { NextConfig } from "next";

import { ACCESS_COOKIE, SESSION_HINT_COOKIE } from "./src/lib/auth/cookie-names";

// Backend service origins (server-side only). The browser only ever talks to Next.js (BFF):
// - Bearer-protected resource APIs are forwarded with the rewrites below; src/proxy.ts attaches
//   the user's access token from its httpOnly cookie.
// - The auth service's token endpoints (/auth/*) are called only from the route handlers in
//   src/app/api/auth/*, which keep tokens in cookies. Only its signed-in resources
//   (/users, /auth/sessions, /auth/password/change) are rewritten.
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL ?? "http://127.0.0.1:8101";
// Each user's learning progress and activity (ADR 0011) and lab notes (ADR 0012).
const ROADMAPS_SERVICE_URL = process.env.ROADMAPS_SERVICE_URL ?? "http://127.0.0.1:8103";

const nextConfig: NextConfig = {
  // The dev badge covers the account button and the phone tab bar; error overlays still show.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return {
      // Signed-out visitors (no session cookies) get the public landing page at "/" (ADR 0015).
      beforeFiles: [
        {
          source: "/",
          missing: [
            { type: "cookie", key: ACCESS_COOKIE },
            { type: "cookie", key: SESSION_HINT_COOKIE },
          ],
          destination: "/welcome",
        },
      ],
      afterFiles: [
        { source: "/api/v1/progress", destination: `${ROADMAPS_SERVICE_URL}/api/v1/progress` },
        {
          source: "/api/v1/progress/:path*",
          destination: `${ROADMAPS_SERVICE_URL}/api/v1/progress/:path*`,
        },
        { source: "/api/v1/activity", destination: `${ROADMAPS_SERVICE_URL}/api/v1/activity` },
        // Each user's own copy of a lab guide (ADR 0012).
        {
          source: "/api/v1/lab-notes/:path*",
          destination: `${ROADMAPS_SERVICE_URL}/api/v1/lab-notes/:path*`,
        },
        { source: "/api/v1/users/:path*", destination: `${AUTH_SERVICE_URL}/api/v1/users/:path*` },
        // Signed-in account APIs on the auth service (Bearer-protected, no tokens in responses).
        {
          source: "/api/v1/auth/sessions",
          destination: `${AUTH_SERVICE_URL}/api/v1/auth/sessions`,
        },
        {
          source: "/api/v1/auth/sessions/:path*",
          destination: `${AUTH_SERVICE_URL}/api/v1/auth/sessions/:path*`,
        },
        {
          source: "/api/v1/auth/password/change",
          destination: `${AUTH_SERVICE_URL}/api/v1/auth/password/change`,
        },
      ],
    };
  },
};

export default nextConfig;

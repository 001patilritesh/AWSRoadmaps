import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, SESSION_HINT_COOKIE } from "@/lib/auth/cookie-names";

/**
 * Runs before every route and before `next.config` rewrites:
 * 1. CSRF: state-changing `/api/*` requests must come from our own origin.
 * 2. Token forwarding: `/api/v1/*` (rewritten to backend services) gets `Authorization: Bearer`
 *    from the httpOnly access cookie; client-supplied Authorization and Cookie headers are dropped.
 * 3. Page guard: signed-out users are sent to /login (except on public pages such as the
 *    email-verification page); signed-in users skip the guest-only pages (/login, /register,
 *    /forgot-password).
 * 4. Landing page: "/" is public for signed-out visitors (and search engines), who get the landing
 *    page there through next.config.ts; signed-in users get their Home.
 */

/** The public landing page (app/(marketing)/welcome), served at "/" when signed out. */
const LANDING_PAGE = "/welcome";
const GUEST_ONLY_PAGES = new Set(["/login", "/register", "/forgot-password"]);
/**
 * Reachable signed in or out: entering an emailed verification code, the landing page, and the
 * files search engines and link previews read (app/robots.ts, sitemap.ts, opengraph-image.tsx).
 */
const PUBLIC_PAGES = new Set([
  ...GUEST_ONLY_PAGES,
  "/verify-email",
  LANDING_PAGE,
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image",
  "/manifest.webmanifest",
]);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const BACKEND_API_PREFIX = "/api/v1/";

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === request.headers.get("host");
    } catch {
      return false;
    }
  }
  return request.headers.get("sec-fetch-site") === "same-origin";
}

function handleApi(request: NextRequest): NextResponse {
  if (!SAFE_METHODS.has(request.method) && !isSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: "csrf_rejected", message: "Cross-site request blocked" } },
      { status: 403 },
    );
  }
  if (!request.nextUrl.pathname.startsWith(BACKEND_API_PREFIX)) return NextResponse.next();

  const headers = new Headers(request.headers);
  headers.delete("authorization");
  headers.delete("cookie"); // backend services authenticate by Bearer only
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  return NextResponse.next({ request: { headers } });
}

function handlePage(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(ACCESS_COOKIE) || request.cookies.has(SESSION_HINT_COOKIE);
  const isPublic = PUBLIC_PAGES.has(pathname);

  // Signed-out visitors at "/" get the landing page through the `beforeFiles` rewrite in
  // next.config.ts, which Next.js always serves internally. A rewrite from here would carry the
  // proxy's https://localhost origin and be fetched as an external URL behind Caddy.
  if (pathname === "/" && !hasSession) return NextResponse.next();

  if (!isPublic && !hasSession) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }
  if (GUEST_ONLY_PAGES.has(pathname) && hasSession) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export function proxy(request: NextRequest): NextResponse {
  return request.nextUrl.pathname.startsWith("/api/") ? handleApi(request) : handlePage(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};

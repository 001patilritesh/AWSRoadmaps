import { NextResponse, type NextRequest } from "next/server";

import { callAuthService, errorCode, errorResponse, relayError } from "@/lib/auth/auth-service";
import { REFRESH_COOKIE } from "@/lib/auth/cookie-names";
import {
  clearSessionCookies,
  setSessionCookies,
  type TokenResponse,
} from "@/lib/auth/session-cookies";

/** Code the auth service returns when a concurrent request already rotated this refresh token. */
const SUPERSEDED = "refresh_token_superseded";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    const res = errorResponse(401, "unauthorized", "Not signed in");
    clearSessionCookies(res);
    return res;
  }

  const upstream = await callAuthService(request, "/auth/refresh", { refresh_token: refreshToken });
  if (upstream.ok) {
    const tokens = (await upstream.json()) as TokenResponse;
    const res = NextResponse.json({ user: tokens.user });
    setSessionCookies(res, tokens);
    return res;
  }

  // A parallel refresh won the race and has set fresh cookies: keep them, let the caller retry.
  // Also keep the session when the auth service is merely unreachable.
  const keepCookies = upstream.status >= 500 || (await errorCode(upstream)) === SUPERSEDED;
  const res = await relayError(upstream);
  if (!keepCookies) clearSessionCookies(res);
  return res;
}

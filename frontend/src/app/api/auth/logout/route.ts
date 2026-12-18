import { NextResponse, type NextRequest } from "next/server";

import { callAuthService } from "@/lib/auth/auth-service";
import { REFRESH_COOKIE } from "@/lib/auth/cookie-names";
import { clearSessionCookies } from "@/lib/auth/session-cookies";

/** Revoke the session server-side (best effort), then always clear the cookies. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await callAuthService(request, "/auth/logout", { refresh_token: refreshToken });
  }
  const res = new NextResponse(null, { status: 204 });
  clearSessionCookies(res);
  return res;
}

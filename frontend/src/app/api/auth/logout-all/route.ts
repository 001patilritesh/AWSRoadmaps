import type { NextRequest, NextResponse } from "next/server";

import { callAuthService, errorResponse, relayResponse } from "@/lib/auth/auth-service";
import { ACCESS_COOKIE } from "@/lib/auth/cookie-names";
import { clearSessionCookies } from "@/lib/auth/session-cookies";

/** Sign out on every device (revokes all sessions), then clear this browser's cookies. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const bearer = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!bearer) return errorResponse(401, "unauthorized", "Not signed in");

  const res = await relayResponse(
    await callAuthService(request, "/auth/logout-all", {}, { bearer }),
  );
  if (res.ok) clearSessionCookies(res);
  return res;
}

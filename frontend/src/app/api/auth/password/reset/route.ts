import type { NextRequest, NextResponse } from "next/server";

import {
  callAuthService,
  errorResponse,
  readJsonObject,
  relayResponse,
} from "@/lib/auth/auth-service";
import { clearSessionCookies } from "@/lib/auth/session-cookies";

/**
 * Reset the password with the emailed 6-digit code. A reset signs out every session server-side, so a
 * session this browser may still hold is cleared too (its access token would otherwise keep
 * working until it expires, and the user would look signed in with the old password).
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await readJsonObject(request);
  if (!body) return errorResponse(400, "bad_request", "Expected a JSON body");

  const res = await relayResponse(
    await callAuthService(request, "/auth/password/reset", {
      email: body.email,
      code: body.code,
      password: body.password,
    }),
  );
  if (res.ok) clearSessionCookies(res);
  return res;
}

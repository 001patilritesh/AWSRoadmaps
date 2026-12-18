import type { NextRequest, NextResponse } from "next/server";

import {
  callAuthService,
  errorResponse,
  readJsonObject,
  relayResponse,
} from "@/lib/auth/auth-service";
import { ACCESS_COOKIE } from "@/lib/auth/cookie-names";
import { clearSessionCookies } from "@/lib/auth/session-cookies";

/** Delete the signed-in account (password required), then clear this browser's cookies. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const bearer = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!bearer) return errorResponse(401, "unauthorized", "Not signed in");
  const body = await readJsonObject(request);
  if (!body) return errorResponse(400, "bad_request", "Expected a JSON body");

  const upstream = await callAuthService(
    request,
    "/users/me",
    { password: body.password },
    { method: "DELETE", bearer },
  );
  const res = await relayResponse(upstream);
  if (res.ok) clearSessionCookies(res);
  return res;
}

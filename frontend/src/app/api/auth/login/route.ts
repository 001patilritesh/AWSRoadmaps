import { NextResponse, type NextRequest } from "next/server";

import {
  callAuthService,
  errorResponse,
  readJsonObject,
  relayError,
} from "@/lib/auth/auth-service";
import { setSessionCookies, type TokenResponse } from "@/lib/auth/session-cookies";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await readJsonObject(request);
  if (!body) return errorResponse(400, "bad_request", "Expected a JSON body");

  const upstream = await callAuthService(request, "/auth/login", {
    email: body.email,
    password: body.password,
  });
  if (!upstream.ok) return relayError(upstream);

  const tokens = (await upstream.json()) as TokenResponse;
  const res = NextResponse.json({ user: tokens.user });
  setSessionCookies(res, tokens);
  return res;
}

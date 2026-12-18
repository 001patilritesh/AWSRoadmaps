import { NextResponse, type NextRequest } from "next/server";

import {
  callAuthService,
  errorResponse,
  readJsonObject,
  relayError,
} from "@/lib/auth/auth-service";
import { setSessionCookies, type TokenResponse } from "@/lib/auth/session-cookies";

/**
 * Register, then sign in with the same credentials.
 * 201 `{ user }` = new account, signed in. 202 `{ message }` = the auth service's generic answer
 * (e.g. the email was taken); the UI sends the user to the sign-in page. No enumeration detail.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await readJsonObject(request);
  if (!body) return errorResponse(400, "bad_request", "Expected a JSON body");

  const registered = await callAuthService(request, "/auth/register", {
    email: body.email,
    password: body.password,
    full_name: body.full_name,
  });
  if (!registered.ok) return relayError(registered);
  const { message } = (await registered.json()) as { message: string };

  const login = await callAuthService(request, "/auth/login", {
    email: body.email,
    password: body.password,
  });
  if (!login.ok) return NextResponse.json({ message }, { status: 202 });

  const tokens = (await login.json()) as TokenResponse;
  const res = NextResponse.json({ user: tokens.user }, { status: 201 });
  setSessionCookies(res, tokens);
  return res;
}

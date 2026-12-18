import "server-only";

import type { NextResponse } from "next/server";

import {
  ACCESS_COOKIE,
  COOKIE_SECURE,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  SESSION_HINT_COOKIE,
} from "./cookie-names";

/** Token pair as returned by the auth service (`TokenResponse`). Never sent to the browser. */
export type TokenResponse = {
  token_type: "Bearer";
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
  user: unknown;
};

const BASE = { httpOnly: true, secure: COOKIE_SECURE } as const;

/** Move the tokens into httpOnly cookies: JavaScript in the browser can never read them. */
export function setSessionCookies(res: NextResponse, tokens: TokenResponse): void {
  res.cookies.set(ACCESS_COOKIE, tokens.access_token, {
    ...BASE,
    sameSite: "lax",
    path: "/",
    maxAge: tokens.expires_in,
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refresh_token, {
    ...BASE,
    sameSite: "strict",
    path: REFRESH_COOKIE_PATH,
    maxAge: tokens.refresh_expires_in,
  });
  res.cookies.set(SESSION_HINT_COOKIE, "1", {
    ...BASE,
    sameSite: "lax",
    path: "/",
    maxAge: tokens.refresh_expires_in,
  });
}

export function clearSessionCookies(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", { ...BASE, path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...BASE, path: REFRESH_COOKIE_PATH, maxAge: 0 });
  res.cookies.set(SESSION_HINT_COOKIE, "", { ...BASE, path: "/", maxAge: 0 });
}

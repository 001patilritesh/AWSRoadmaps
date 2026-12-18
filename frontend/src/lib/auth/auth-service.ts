import "server-only";

import { NextResponse, type NextRequest } from "next/server";

/**
 * Server-side client for the auth service's token endpoints. Only BFF route handlers use it;
 * the browser never reaches the auth service's `/auth/*` endpoints directly.
 */

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL ?? "http://127.0.0.1:8101";
const TIMEOUT_MS = 5000;
const FORWARDED_HEADERS = ["user-agent", "x-forwarded-for", "x-request-id"] as const;

export function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

type CallOptions = {
  method?: "POST" | "DELETE";
  /** Access token to send as `Authorization: Bearer` (for signed-in endpoints). */
  bearer?: string;
};

/** Send JSON to `/api/v1<path>` on the auth service; network failures become a 503 response. */
export async function callAuthService(
  request: NextRequest,
  path: string,
  body: unknown,
  { method = "POST", bearer }: CallOptions = {},
): Promise<Response> {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (bearer) headers.set("Authorization", `Bearer ${bearer}`);
  try {
    return await fetch(`${AUTH_SERVICE_URL}/api/v1${path}`, {
      method,
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return errorResponse(503, "auth_unavailable", "Sign-in is temporarily unavailable");
  }
}

/** Relay an upstream response (success or error) with its status and JSON body. */
export async function relayResponse(upstream: Response): Promise<NextResponse> {
  if (upstream.status === 204) return new NextResponse(null, { status: 204 });
  if (!upstream.ok) return relayError(upstream);
  const body: unknown = await upstream.json().catch(() => ({}));
  return NextResponse.json(body, { status: upstream.status });
}

/**
 * A route handler that forwards selected JSON fields to a public auth-service endpoint.
 * Only the listed fields are passed on, so the browser can't smuggle extra parameters.
 */
export function forwardFields(path: string, fields: readonly string[]) {
  return async function POST(request: NextRequest): Promise<NextResponse> {
    const body = await readJsonObject(request);
    if (!body) return errorResponse(400, "bad_request", "Expected a JSON body");
    const picked = Object.fromEntries(fields.map((f) => [f, body[f]]));
    return relayResponse(await callAuthService(request, path, picked));
  };
}

/** Relay an upstream error unchanged (status + envelope), minus upstream-only headers. */
export async function relayError(upstream: Response): Promise<NextResponse> {
  const body: unknown = await upstream.json().catch(() => ({
    error: { code: "auth_error", message: "Authentication failed" },
  }));
  return NextResponse.json(body, { status: upstream.status });
}

/** Read a JSON object body; `null` if it is missing or not an object. */
export async function readJsonObject(
  request: NextRequest,
): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === "object" && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export async function errorCode(res: Response): Promise<string | undefined> {
  const body = (await res
    .clone()
    .json()
    .catch(() => null)) as { error?: { code?: string } } | null;
  return body?.error?.code;
}

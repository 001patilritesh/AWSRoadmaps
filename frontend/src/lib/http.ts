/**
 * The single HTTP client for talking to backend services through the Next.js BFF (`/api/*`).
 * Feature modules wrap this in typed functions (`src/features/<feature>/api.ts`).
 *
 * Session handling: tokens live in httpOnly cookies the browser sends automatically. On a 401
 * the client refreshes the session once (concurrent 401s share one refresh) and retries; if the
 * refresh fails the user is sent to the sign-in page.
 */

const API_BASE = "/api/v1";
const REFRESH_URL = "/api/auth/refresh";
const LOGIN_PAGE = "/login";
const UNAUTHORIZED = 401;
/** A parallel refresh already rotated the token and set new cookies: retrying is safe. */
const SUPERSEDED = "refresh_token_superseded";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorEnvelope = { error?: { code?: string; message?: string }; detail?: unknown };

async function toApiError(res: Response): Promise<ApiError> {
  let code = "http_error";
  let message = res.statusText || `Request failed (${res.status})`;
  try {
    const body = (await res.json()) as ErrorEnvelope;
    if (body.error?.message) {
      code = body.error.code ?? code;
      message = body.error.message;
    } else if (Array.isArray(body.detail)) {
      code = "validation_failed";
      message = body.detail
        .map((d: { msg?: string }) => d.msg)
        .filter(Boolean)
        .join("; ");
    }
  } catch {
    // Non-JSON error body: keep the status text.
  }
  return new ApiError(res.status, code, message);
}

let refreshInFlight: Promise<boolean> | null = null;

/** Refresh the session; concurrent callers share the same in-flight request. */
function refreshSession(): Promise<boolean> {
  refreshInFlight ??= fetch(REFRESH_URL, { method: "POST" })
    .then(async (res) => res.ok || (await toApiError(res)).code === SUPERSEDED)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

function redirectToLogin(): void {
  if (typeof window === "undefined" || window.location.pathname === LOGIN_PAGE) return;
  const next = `${window.location.pathname}${window.location.search}`;
  // A hard navigation on purpose: lib/ has no router, and it drops all client state of the
  // ended session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`${LOGIN_PAGE}?next=${encodeURIComponent(next)}`);
}

type RequestOptions = {
  /** Refresh + retry once on 401. Off for the auth endpoints themselves. */
  canRefresh?: boolean;
};

/** Fetch with the session and error handling; the caller reads the body. */
async function send(
  url: string,
  init?: RequestInit,
  { canRefresh = true }: RequestOptions = {},
): Promise<Response> {
  // For a file upload (FormData) the browser sets the Content-Type itself, with the boundary.
  const contentType: HeadersInit =
    init?.body instanceof FormData ? {} : { "Content-Type": "application/json" };
  const attempt = () => fetch(url, { ...init, headers: { ...contentType, ...init?.headers } });

  let res = await attempt();
  if (res.status === UNAUTHORIZED && canRefresh) {
    if (await refreshSession()) res = await attempt();
    if (res.status === UNAUTHORIZED) redirectToLogin();
  }
  if (!res.ok) throw await toApiError(res);
  return res;
}

/** Fetch any BFF URL (e.g. `/api/auth/login`) with JSON handling and the error envelope. */
export async function request<T>(
  url: string,
  init?: RequestInit,
  options?: RequestOptions,
): Promise<T> {
  const res = await send(url, init, options);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Call a backend resource API under `/api/v1` (e.g. `http("/users/me")`). */
export function http<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(`${API_BASE}${path}`, init);
}

/** Download a file from a backend resource API, e.g. `httpBlob("/users/me/resume/file")`. */
export async function httpBlob(path: string, init?: RequestInit): Promise<Blob> {
  const res = await send(`${API_BASE}${path}`, init);
  return res.blob();
}

export function errorMessage(err: unknown, fallback = "Something went wrong"): string {
  return err instanceof Error ? err.message : fallback;
}

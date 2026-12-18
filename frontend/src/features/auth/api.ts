import { http, request } from "@/lib/http";

import type {
  LoginInput,
  MessageResponse,
  RegisterInput,
  RegisterResult,
  SessionInfo,
  User,
} from "./types";

/** Endpoints for signed-out users: a 401 there is a real answer, not an expired session. */
const NO_REFRESH = { canRefresh: false };

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const authApi = {
  // Signing in and out (BFF route handlers set or clear the httpOnly cookies).
  login: (data: LoginInput) => request<{ user: User }>("/api/auth/login", post(data), NO_REFRESH),
  register: (data: RegisterInput) =>
    request<RegisterResult>("/api/auth/register", post(data), NO_REFRESH),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }, NO_REFRESH),
  logoutAll: () => request<void>("/api/auth/logout-all", { method: "POST" }),

  // Codes sent by email (public: the user is not signed in yet).
  verifyEmail: (email: string, code: string) =>
    request<void>("/api/auth/verify-email", post({ email, code }), NO_REFRESH),
  resendVerification: (email: string) =>
    request<MessageResponse>("/api/auth/verify-email/resend", post({ email }), NO_REFRESH),
  forgotPassword: (email: string) =>
    request<MessageResponse>("/api/auth/password/forgot", post({ email }), NO_REFRESH),
  resetPassword: (email: string, code: string, password: string) =>
    request<void>("/api/auth/password/reset", post({ email, code, password }), NO_REFRESH),

  // The signed-in account.
  me: () => http<User>("/users/me"),
  updateMe: (data: Pick<User, "full_name">) =>
    http<User>("/users/me", { method: "PATCH", body: JSON.stringify(data) }),
  changePassword: (current_password: string, new_password: string) =>
    http<void>("/auth/password/change", post({ current_password, new_password })),
  requestEmailChange: (password: string, new_email: string) =>
    http<MessageResponse>("/users/me/email", post({ password, new_email })),
  confirmEmailChange: (code: string) => http<User>("/users/me/email/confirm", post({ code })),
  deleteAccount: (password: string) =>
    request<void>("/api/auth/delete-account", post({ password })),
  sessions: () => http<SessionInfo[]>("/auth/sessions"),
  revokeSession: (id: string) => http<void>(`/auth/sessions/${id}`, { method: "DELETE" }),
};

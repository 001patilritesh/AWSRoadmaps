/** Mirrors the auth service's `UserRead` schema. */
export type User = {
  id: string;
  email: string;
  full_name: string | null;
  email_verified: boolean;
  roles: string[];
  created_at: string;
};

export type LoginInput = { email: string; password: string };

export type RegisterInput = LoginInput & { full_name?: string };

/** 201 = account created and signed in; 202 = generic answer, user must sign in. */
export type RegisterResult = { user: User } | { message: string };

/** Mirrors the auth service's `SessionRead`: one signed-in device. */
export type SessionInfo = {
  id: string;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
  last_seen_at: string;
  is_current: boolean;
};

export type MessageResponse = { message: string };

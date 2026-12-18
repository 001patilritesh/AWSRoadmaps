"use client";

import { useCallback, useEffect, useState } from "react";

import { authApi } from "../../api";
import type { SessionInfo, User } from "../../types";
import { ChangeEmailSection } from "./change-email-section";
import { ChangePasswordSection } from "./change-password-section";
import { DeleteAccountSection } from "./delete-account-section";
import { ProfileSection } from "./profile-section";
import { SessionsSection } from "./sessions-section";

export function AccountView() {
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);

  const loadSessions = useCallback(() => {
    authApi
      .sessions()
      .then(setSessions)
      .catch(() => {
        // 401s redirect to /login inside lib/http.
      });
  }, []);

  useEffect(() => {
    authApi
      .me()
      .then(setUser)
      .catch(() => {
        // 401s redirect to /login inside lib/http.
      });
    loadSessions();
  }, [loadSessions]);

  if (!user) return <p className="text-sm text-muted-foreground">Loading your account…</p>;

  return (
    <div className="grid gap-6">
      <ProfileSection user={user} onUpdated={setUser} />
      <ChangeEmailSection onChanged={setUser} />
      <ChangePasswordSection onChanged={loadSessions} />
      <SessionsSection sessions={sessions} onChanged={loadSessions} />
      <DeleteAccountSection />
    </div>
  );
}

"use client";

import { MonitorSmartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { errorMessage } from "@/lib/http";

import { authApi } from "../../api";
import type { SessionInfo } from "../../types";

type SessionsSectionProps = {
  sessions: SessionInfo[] | null;
  onChanged: () => void;
};

/** A short, human label for a user-agent string ("Chrome on Windows"). */
function describeDevice(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";
  const browser =
    [/Edg\//, /Firefox\//, /Chrome\//, /Safari\//]
      .map((re, i) => (re.test(userAgent) ? ["Edge", "Firefox", "Chrome", "Safari"][i] : null))
      .find(Boolean) ?? "Browser";
  const os =
    [/Windows/, /Android/, /iPhone|iPad/, /Mac OS X/, /Linux/]
      .map((re, i) =>
        re.test(userAgent) ? ["Windows", "Android", "iOS", "macOS", "Linux"][i] : null,
      )
      .find(Boolean) ?? "an unknown system";
  return `${browser} on ${os}`;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function SessionsSection({ sessions, onChanged }: SessionsSectionProps) {
  const router = useRouter();

  async function revoke(id: string) {
    try {
      await authApi.revokeSession(id);
      toast.success("Device signed out");
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err, "Could not sign out that device"));
    }
  }

  async function signOutEverywhere() {
    try {
      await authApi.logoutAll();
    } catch (err) {
      toast.error(errorMessage(err, "Could not sign out everywhere"));
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where you&apos;re signed in</CardTitle>
        <CardDescription>Sign out any device you don&apos;t recognise.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {sessions === null && <p className="text-sm text-muted-foreground">Loading…</p>}
        <ul className="divide-y">
          {sessions?.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <MonitorSmartphone className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  {describeDevice(s.user_agent)}
                  {s.is_current && <Badge variant="secondary">This device</Badge>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {s.ip_address ?? "Unknown IP"} · last active {formatDate(s.last_seen_at)}
                </p>
              </div>
              {!s.is_current && (
                <Button variant="outline" size="sm" onClick={() => revoke(s.id)}>
                  Sign out
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Button variant="destructive" onClick={signOutEverywhere}>
          Sign out everywhere
        </Button>
      </CardContent>
    </Card>
  );
}

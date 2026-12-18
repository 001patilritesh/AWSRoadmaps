import type { Metadata } from "next";
import { Suspense } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Sign in · AWS Roadmaps" };

/** Messages for `?verified=1`, `?reset=1`, `?deleted=1` after the matching flow. */
const NOTICES: Record<string, string> = {
  verified: "Your email is verified. Sign in to get started.",
  reset: "Your password was reset and you were signed out everywhere. Sign in with the new one.",
  deleted: "Your account was deleted.",
};

async function LoginContent({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const key = Object.keys(NOTICES).find((k) => params[k]);
  return <LoginForm notice={key ? NOTICES[key] : undefined} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in</CardTitle>
        <CardDescription>Welcome back to AWS Roadmaps.</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense>
          <LoginContent {...props} />
        </Suspense>
      </CardContent>
    </Card>
  );
}

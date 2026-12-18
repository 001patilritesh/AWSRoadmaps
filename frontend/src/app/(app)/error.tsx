"use client";

import { Button } from "@/components/ui/button";

type ErrorPageProps = { error: unknown; retry: () => void };

/** Shown in place of a page that crashed; the menu around it keeps working. */
export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <div role="alert" className="mx-auto w-full max-w-3xl space-y-4 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight">This page could not be shown</h1>
      <p className="text-pretty text-muted-foreground">
        Something went wrong while drawing it. Your data is not affected.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}

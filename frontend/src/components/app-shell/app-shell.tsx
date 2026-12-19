import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand-logo";

import { TopNav } from "./top-nav";

type AppShellProps = {
  /** Right end of the top bar, e.g. theme toggle and user menu. */
  actions: ReactNode;
  children: ReactNode;
};

/**
 * Signed-in page frame: a sticky glass bar across the top (brand, menu, actions) and the page
 * below it. Pages choose their own width; full-screen pages such as the roadmap canvas use it all.
 */
export function AppShell({ actions, children }: AppShellProps) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 h-16 border-b bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-full w-full max-w-[1600px] items-center gap-4 px-4 md:px-6">
          <Link
            href="/"
            className="flex items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandLogo className="h-8 max-sm:[&>span:last-child]:hidden" />
          </Link>
          <div className="flex flex-1 justify-center">
            <TopNav />
          </div>
          <div className="flex items-center gap-1.5">{actions}</div>
        </div>
      </header>
      <main className="flex min-w-0 flex-1 flex-col px-4 py-8 md:px-8 md:py-10">{children}</main>
    </div>
  );
}

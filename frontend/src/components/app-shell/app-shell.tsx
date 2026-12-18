import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand-logo";

import { SidebarNav } from "./sidebar-nav";

type AppShellProps = {
  /** Shown at the bottom of the sidebar (top-right on small screens), e.g. theme and user menu. */
  actions: ReactNode;
  children: ReactNode;
};

/**
 * Signed-in page frame: a floating glass sidebar on the left and the page content on the right.
 * On small screens the menu becomes a tab bar floating at the bottom.
 */
export function AppShell({ actions, children }: AppShellProps) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {/* Glass only from md up: a backdrop-filter here would trap the fixed tab bar inside it. */}
      <aside className="flex flex-col gap-6 px-4 pt-4 md:sticky md:top-3 md:m-3 md:mr-0 md:h-[calc(100svh-1.5rem)] md:w-60 md:shrink-0 md:rounded-3xl md:glass md:px-3 md:py-5">
        <div className="flex items-center justify-between gap-2 md:px-2">
          <Link
            href="/"
            className="flex items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-1 md:hidden">{actions}</div>
        </div>
        <SidebarNav />
        <div className="mt-auto hidden items-center justify-between gap-2 px-2 md:flex">
          {actions}
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-8 pb-32 md:px-8 md:py-10">{children}</main>
    </div>
  );
}

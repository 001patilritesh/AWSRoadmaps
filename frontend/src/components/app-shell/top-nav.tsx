"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActive, NAV_ITEMS } from "./nav-items";

/** The main menu: pill links in the top bar (icons only on small screens). */
export function TopNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main">
      <ul className="flex items-center gap-1 rounded-full bg-muted/60 p-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isCurrent = isActive(href, pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-label={label}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isCurrent
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className={cn("size-4", isCurrent && "text-primary")} aria-hidden />
                <span className="max-sm:sr-only">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActive, NAV_ITEMS } from "./nav-items";

/** The main menu: a list in the sidebar, or a floating tab bar on small screens. */
export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="max-md:fixed max-md:inset-x-3 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:z-40 max-md:rounded-3xl max-md:glass max-md:p-1.5"
    >
      <ul className="flex md:flex-col md:gap-1">
        {NAV_ITEMS.map(({ href, label, shortLabel, icon: Icon }) => {
          const isCurrent = isActive(href, pathname);
          return (
            <li key={href} className="min-w-0 max-md:flex-1">
              <Link
                href={href}
                aria-label={label}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "flex items-center font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  "max-md:flex-col max-md:gap-1 max-md:rounded-[1.125rem] max-md:py-2 max-md:text-[0.625rem]",
                  "md:gap-3 md:rounded-xl md:px-3 md:py-2 md:text-sm",
                  isCurrent
                    ? "text-primary max-md:bg-primary/12 md:bg-sidebar-primary md:text-sidebar-primary-foreground"
                    : "text-muted-foreground hover:text-foreground md:text-foreground/80 md:hover:bg-sidebar-accent",
                )}
              >
                <Icon
                  className={cn("size-5 md:size-4.5", !isCurrent && "md:text-primary")}
                  aria-hidden
                />
                <span className="max-w-full truncate md:hidden">{shortLabel ?? label}</span>
                <span className="max-md:hidden">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

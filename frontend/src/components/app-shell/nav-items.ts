import { HomeIcon, MapIcon, UserRoundIcon, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  /** Used in the tab bar on small screens, where space is tight. */
  shortLabel?: string;
  icon: LucideIcon;
};

/** The sidebar's pages, in display order. Add a page here to put it in the menu. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/roadmaps", label: "Roadmaps", shortLabel: "Maps", icon: MapIcon },
  { href: "/account", label: "Account", shortLabel: "Me", icon: UserRoundIcon },
];

/** "/" matches only itself; other items also match their sub-pages. */
export function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

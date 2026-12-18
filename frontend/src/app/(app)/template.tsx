import type { ReactNode } from "react";

/** Unlike a layout, a template mounts again on every navigation, so each page eases in. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <div className="motion-safe:animate-rise">{children}</div>;
}

import { AppShell } from "@/components/app-shell/app-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/features/auth/components/user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      actions={
        <>
          <UserMenu />
          <ThemeToggle />
        </>
      }
    >
      {children}
    </AppShell>
  );
}

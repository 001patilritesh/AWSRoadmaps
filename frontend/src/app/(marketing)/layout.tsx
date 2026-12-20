import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";
import { GitHubMark } from "@/components/github-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { SITE } from "@/lib/site";

/** Public pages for visitors who are not signed in: the landing page. */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <nav
          aria-label="Main"
          className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4"
        >
          <Link href="/" aria-label={`${SITE.name} home`}>
            <BrandLogo className="h-8" />
          </Link>
          <div className="flex items-center gap-1.5">
            <a
              href={SITE.repoUrl}
              aria-label="Source code on GitHub"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <GitHubMark className="size-4" />
            </a>
            <ThemeToggle />
            <Link
              href="/login"
              className={buttonVariants({ variant: "ghost", className: "max-sm:hidden" })}
            >
              Sign in
            </Link>
            <Link href="/register" className={buttonVariants()}>
              Start free
            </Link>
          </div>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground">
          <p>
            {SITE.name} is free and open source under the {SITE.license} license.{" "}
            <a href={SITE.repoUrl} className="font-medium text-foreground hover:underline">
              Contribute on GitHub
            </a>
            .
          </p>
          <p className="text-xs text-pretty">
            Not affiliated with or endorsed by Amazon Web Services. AWS, the AWS certification
            badges and the AWS Architecture Icons are trademarks of Amazon.com, Inc. or its
            affiliates, used here only to identify the certifications and services.
          </p>
        </div>
      </footer>
    </div>
  );
}

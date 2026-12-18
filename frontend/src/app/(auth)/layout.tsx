import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wallpaper } from "@/components/wallpaper";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative isolate flex flex-1 items-center justify-center px-4 py-12">
      <Wallpaper />
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <BrandLogo className="h-20" />
        </div>
        {children}
      </div>
    </main>
  );
}

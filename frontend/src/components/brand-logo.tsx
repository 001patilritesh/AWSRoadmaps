import { cn } from "cn";
import { RouteIcon } from "lucide-react";

type BrandLogoProps = { className?: string };

/** The app's name with its mark; sized by the height given in `className` (default h-9). */
export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <span className={cn("flex h-9 items-center gap-2", className)}>
      <span className="flex aspect-square h-full items-center justify-center rounded-[28%] bg-primary text-primary-foreground">
        <RouteIcon className="size-[55%]" aria-hidden />
      </span>
      <span className="text-lg leading-none font-semibold tracking-tight">AWS Roadmaps</span>
    </span>
  );
}

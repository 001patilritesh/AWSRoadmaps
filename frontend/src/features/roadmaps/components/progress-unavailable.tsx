import { CloudOffIcon, RotateCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * A quiet notice above the canvas when the user's progress could not be loaded. The map
 * still works; only marking services explored waits for the roadmaps service.
 */
export function ProgressUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-center gap-3 border-b bg-background py-2 pr-2 pl-3 text-sm"
    >
      <CloudOffIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <p className="min-w-0 truncate text-muted-foreground">
        <span className="sm:hidden">Progress unavailable</span>
        <span className="max-sm:hidden">Progress tracking is unavailable right now.</span>
      </p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RotateCwIcon aria-hidden />
        Try again
      </Button>
    </div>
  );
}

"use client";

import { CheckIcon, Loader2Icon } from "lucide-react";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Roadmap, RoadmapService } from "../schema";

import { ServiceIcon } from "./service-icon";

type ServiceDialogProps = {
  roadmap: Roadmap;
  service: RoadmapService | null;
  icons: ReadonlySet<string>;
  /** When the user explored this service (ISO time), if they did. */
  exploredAt?: string;
  /** Progress has loaded, so the explored toggle can be used. */
  canTrack: boolean;
  isSaving: boolean;
  /** Gets the button's centre on screen, where the celebration starts. */
  onToggleExplored: (origin: { x: number; y: number }) => void;
  onClose: () => void;
};

const EXPLORED_DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/** What to learn about one service, which exam domains test it, and marking it as explored. */
export function ServiceDialog({
  roadmap,
  service,
  icons,
  exploredAt,
  canTrack,
  isSaving,
  onToggleExplored,
  onClose,
}: ServiceDialogProps) {
  const category = service ? roadmap.categories[service.category] : undefined;
  const domains = roadmap.domains.filter((d) => service?.domains.includes(d.id));

  return (
    <Dialog open={service !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {service && category && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <ServiceIcon
                  icon={service.icon}
                  hasIcon={icons.has(service.icon)}
                  name={service.name}
                  color={category.color}
                  size={48}
                />
                <div className="min-w-0">
                  <DialogTitle>{service.name}</DialogTitle>
                  <p className="text-sm text-muted-foreground">{category.label}</p>
                </div>
              </div>
              <DialogDescription className="pt-2">{service.why}</DialogDescription>
            </DialogHeader>
            {service.topics.length > 0 && (
              <section>
                <h3 className="mb-2 text-sm font-medium">What to learn</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {service.topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h3 className="mb-2 text-sm font-medium">Tested in</h3>
              <div className="flex flex-wrap gap-1.5">
                {domains.map((domain) => (
                  <Badge key={domain.id} variant="secondary">
                    {domain.name} · {domain.weight}%
                  </Badge>
                ))}
              </div>
            </section>
            <DialogFooter className="items-center sm:justify-between">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {exploredAt
                  ? `Explored on ${EXPLORED_DATE.format(new Date(exploredAt))}`
                  : canTrack
                    ? "Not explored yet"
                    : "Progress tracking is unavailable right now"}
              </p>
              <Button
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  onToggleExplored({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
                }}
                disabled={!canTrack || isSaving}
                variant={exploredAt ? "outline" : "default"}
                aria-pressed={exploredAt !== undefined}
              >
                {isSaving ? (
                  <Loader2Icon aria-hidden className="animate-spin" />
                ) : (
                  <CheckIcon
                    key={exploredAt ? "explored" : "not-explored"}
                    aria-hidden
                    className={cn(exploredAt && "motion-safe:animate-pop")}
                  />
                )}
                {exploredAt ? "Mark as not explored" : "Mark as explored"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

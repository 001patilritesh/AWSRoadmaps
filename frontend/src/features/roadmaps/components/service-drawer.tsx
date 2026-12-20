"use client";

import {
  CheckIcon,
  FlaskConicalIcon,
  Loader2Icon,
  Maximize2Icon,
  Minimize2Icon,
} from "lucide-react";
import { useCallback } from "react";

import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@/lib/use-query";

import { hasLab, loadLab } from "../labs/registry";
import type { Roadmap, RoadmapService } from "../schema";
import { useDrawerFrame } from "../use-drawer-frame";

import { LabEditor } from "./lab-editor";
import { ServiceIcon } from "./service-icon";

type ServiceDrawerProps = {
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

/**
 * The panel that slides in from the right for one service: what to learn, which exam domains test
 * it, its hands-on lab guide (when it has one, as the user's own editable copy) and marking it as
 * explored. It floats off the window's edges; drag its left edge to resize it, or go full screen.
 */
export function ServiceDrawer({
  roadmap,
  service,
  icons,
  exploredAt,
  canTrack,
  isSaving,
  onToggleExplored,
  onClose,
}: ServiceDrawerProps) {
  const category = service ? roadmap.categories[service.category] : undefined;
  const frame = useDrawerFrame();

  return (
    <Sheet
      open={service !== null}
      onOpenChange={(open) => {
        if (open) return;
        frame.exitFullScreen();
        onClose();
      }}
    >
      <SheetContent
        side="right"
        data-resizing={frame.isResizing ? "" : undefined}
        style={{ left: frame.left }}
        className={cn(
          "gap-0 overflow-hidden rounded-2xl border shadow-2xl",
          "data-[side=right]:inset-y-3 data-[side=right]:right-3 data-[side=right]:h-auto data-[side=right]:w-auto data-[side=right]:border data-[side=right]:sm:max-w-none",
          // Slides fully in from off-screen, and glides when it is resized or goes full screen.
          "data-[side=right]:data-ending-style:translate-x-[calc(100%+1rem)] data-[side=right]:data-starting-style:translate-x-[calc(100%+1rem)]",
          "data-resizing:transition-none! motion-safe:transition-[left,translate,opacity] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]",
        )}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="absolute top-3 right-11 z-10"
          aria-label={frame.isFullScreen ? "Exit full screen" : "Full screen"}
          aria-pressed={frame.isFullScreen}
          onClick={frame.toggleFullScreen}
        >
          {frame.isFullScreen ? <Minimize2Icon aria-hidden /> : <Maximize2Icon aria-hidden />}
        </Button>
        {service && category && (
          <>
            <SheetHeader className="border-b pr-20">
              <div className="flex items-center gap-3">
                <ServiceIcon
                  icon={service.icon}
                  hasIcon={icons.has(service.icon)}
                  name={service.name}
                  color={category.color}
                  size={48}
                />
                <div className="min-w-0">
                  <SheetTitle>{service.name}</SheetTitle>
                  <p className="text-sm text-muted-foreground">{category.label}</p>
                </div>
              </div>
              <SheetDescription className="pt-2">{service.why}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <Tabs key={service.id} defaultValue={hasLab(service.id) ? "lab" : "about"}>
                <TabsList>
                  <TabsTrigger value="about">About</TabsTrigger>
                  <TabsTrigger value="lab">
                    <FlaskConicalIcon aria-hidden /> Hands-on lab
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="about" className="pt-2">
                  <AboutService roadmap={roadmap} service={service} />
                </TabsContent>
                <TabsContent value="lab" className="pt-2">
                  <ServiceLab serviceId={service.id} />
                </TabsContent>
              </Tabs>
            </div>
            <SheetFooter className="flex-row items-center justify-between border-t">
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
            </SheetFooter>
          </>
        )}
        {/* Last in the panel, so opening it doesn't put the keyboard focus on the edge. */}
        {!frame.isFullScreen && (
          <div
            {...frame.handleProps}
            className="absolute inset-y-0 left-0 z-20 hidden w-2 cursor-ew-resize touch-none outline-none hover:bg-primary/20 focus-visible:bg-primary/30 sm:block"
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function AboutService({ roadmap, service }: { roadmap: Roadmap; service: RoadmapService }) {
  const domains = roadmap.domains.filter((d) => service.domains.includes(d.id));
  return (
    <div className="space-y-4 text-sm">
      {service.topics.length > 0 && (
        <section>
          <h3 className="mb-2 font-medium">What to learn</h3>
          <ul className="list-disc space-y-1 pl-5">
            {service.topics.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3 className="mb-2 font-medium">Tested in</h3>
        <div className="flex flex-wrap gap-1.5">
          {domains.map((domain) => (
            <Badge key={domain.id} variant="secondary">
              {domain.name} · {domain.weight}%
            </Badge>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Loads the service's lab guide on demand; services without one say so. */
function ServiceLab({ serviceId }: { serviceId: string }) {
  const load = useCallback(() => loadLab(serviceId), [serviceId]);
  const { data: lab, error, isStale } = useQuery(load);

  if (!hasLab(serviceId)) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        A hands-on lab for this service is coming soon.
      </p>
    );
  }
  if (error) {
    return <p className="py-6 text-center text-sm text-destructive">Couldn&apos;t load the lab.</p>;
  }
  if (!lab || isStale) {
    return (
      <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2Icon aria-hidden className="size-4 animate-spin" /> Loading the lab…
      </p>
    );
  }
  return <LabEditor key={serviceId} serviceId={serviceId} lab={lab} />;
}

"use client";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Roadmap, RoadmapService } from "../schema";

import { ServiceIcon } from "./service-icon";

type ServiceDialogProps = {
  roadmap: Roadmap;
  service: RoadmapService | null;
  icons: ReadonlySet<string>;
  onClose: () => void;
};

/** What to learn about one service, and which exam domains test it. */
export function ServiceDialog({ roadmap, service, icons, onClose }: ServiceDialogProps) {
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

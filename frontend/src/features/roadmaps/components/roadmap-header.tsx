import { ExternalLinkIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";

import type { Roadmap } from "../schema";

/** The exam at a glance: domains and weights, the category colors, and the official guide. */
export function RoadmapHeader({ roadmap }: { roadmap: Roadmap }) {
  const usedCategories = new Set(roadmap.stages.flatMap((s) => s.services.map((v) => v.category)));
  return (
    <div className="mb-6 grid gap-4">
      <div className="flex flex-wrap gap-2">
        {roadmap.domains.map((domain) => (
          <Badge key={domain.id} variant="outline">
            {domain.name} · {domain.weight}%
          </Badge>
        ))}
        {roadmap.exam && (
          <Badge variant="secondary">
            {roadmap.exam.questions} questions · pass at {roadmap.exam.passingScore}/1000
          </Badge>
        )}
      </div>
      <ul aria-label="Service categories" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {Object.entries(roadmap.categories)
          .filter(([id]) => usedCategories.has(id))
          .map(([id, category]) => (
            <li key={id} className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: category.color }} />
              {category.label}
            </li>
          ))}
      </ul>
      <a
        href={roadmap.examGuideUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        Official exam page <ExternalLinkIcon className="size-3.5" />
      </a>
    </div>
  );
}

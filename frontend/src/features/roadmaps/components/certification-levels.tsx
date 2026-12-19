import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { CERTIFICATION_LEVELS } from "../levels";
import { ROADMAPS } from "../registry";

/** The certification levels in order, each with links to its configured roadmaps. */
export function CertificationLevels() {
  return (
    <ol className="grid gap-4 sm:grid-cols-2">
      {CERTIFICATION_LEVELS.map((level, index) => (
        <li key={level.id}>
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg">{level.name}</CardTitle>
                <Badge variant="secondary">Step {index + 1}</Badge>
              </div>
              <CardDescription>{level.summary}</CardDescription>
              <div className="flex flex-wrap gap-2 pt-1">
                {ROADMAPS.filter((r) => r.level === level.id).map((roadmap) => (
                  <Link
                    key={roadmap.id}
                    href={`/roadmaps/${roadmap.id}`}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    {roadmap.code} roadmap →
                  </Link>
                ))}
              </div>
            </CardHeader>
          </Card>
        </li>
      ))}
    </ol>
  );
}

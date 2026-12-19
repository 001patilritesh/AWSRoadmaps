import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { ROADMAPS } from "../registry";

/** One card per configured roadmap (features/roadmaps/data/*.json). */
export function RoadmapList() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {ROADMAPS.map((roadmap) => {
        const serviceCount = roadmap.stages.reduce((n, s) => n + s.services.length, 0);
        return (
          <li key={roadmap.id}>
            <Link
              href={`/roadmaps/${roadmap.id}`}
              className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg">{roadmap.name}</CardTitle>
                    <Badge variant="secondary">{roadmap.code}</Badge>
                  </div>
                  <CardDescription>
                    {roadmap.stages.length} stages · {serviceCount} services
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

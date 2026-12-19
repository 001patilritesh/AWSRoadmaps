import Image from "next/image";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { ROADMAPS } from "../registry";

/** One card per configured roadmap (features/roadmaps/data/*.json), with its badge and color. */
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
              <Card
                className="h-full border-t-4 border-t-[var(--cert)] transition-shadow hover:shadow-md"
                style={{ ["--cert" as string]: roadmap.theme.color }}
              >
                <CardHeader className="flex items-center gap-4">
                  <Image
                    src={`/cert-badges/${roadmap.badge}`}
                    alt=""
                    width={64}
                    height={64}
                    unoptimized
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-lg leading-tight">{roadmap.name}</CardTitle>
                      <Badge className="shrink-0 bg-[var(--cert)] text-white">{roadmap.code}</Badge>
                    </div>
                    <CardDescription>
                      {roadmap.stages.length} stages · {serviceCount} services
                    </CardDescription>
                  </div>
                </CardHeader>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

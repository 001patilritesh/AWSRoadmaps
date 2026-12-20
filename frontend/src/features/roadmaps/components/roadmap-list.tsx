"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@/lib/use-query";

import { listProgress } from "../api";
import { tallyFromCount, type Tally } from "../progress";
import { ROADMAPS } from "../registry";

/**
 * One card per configured roadmap (features/roadmaps/data/*.json), with its badge, its color and
 * how far the user has got.
 */
export function RoadmapList() {
  const load = useCallback((signal: AbortSignal) => listProgress(signal), []);
  const { data: summaries } = useQuery(load);
  const exploredById = new Map(summaries?.map((s) => [s.roadmap_id, s.explored_count]));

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
                    {summaries && (
                      <CardProgress
                        explored={tallyFromCount(roadmap, exploredById.get(roadmap.id) ?? 0)}
                      />
                    )}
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

/** A thin bar in the certification's color, and the count in words. */
function CardProgress({ explored }: { explored: Tally }) {
  return (
    <div className="space-y-1 pt-1">
      <div
        role="progressbar"
        aria-label="Services explored"
        aria-valuemin={0}
        aria-valuemax={explored.total}
        aria-valuenow={explored.explored}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-[var(--cert)]"
          style={{ width: `${explored.percent}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {explored.isComplete
          ? "Complete: every service explored"
          : `${explored.explored} of ${explored.total} explored · ${explored.percent}%`}
      </p>
    </div>
  );
}

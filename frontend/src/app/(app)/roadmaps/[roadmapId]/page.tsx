import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { RoadmapCanvas } from "@/features/roadmaps/components/roadmap-canvas";
import { RoadmapHeader } from "@/features/roadmaps/components/roadmap-header";
import { availableIcons } from "@/features/roadmaps/icons.server";
import { findRoadmap, ROADMAPS } from "@/features/roadmaps/registry";

export function generateStaticParams() {
  return ROADMAPS.map((roadmap) => ({ roadmapId: roadmap.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/roadmaps/[roadmapId]">): Promise<Metadata> {
  const roadmap = findRoadmap((await params).roadmapId);
  return { title: `${roadmap?.code ?? "Roadmap"} · AWS Roadmaps` };
}

/**
 * Full screen below the top bar: the main area's padding is cancelled so the canvas fills it.
 * The roadmap id is read inside Suspense, so one prefetched shell serves every roadmap link.
 */
export default function RoadmapPage({ params }: PageProps<"/roadmaps/[roadmapId]">) {
  return (
    <div className="-mx-4 -my-8 flex h-[calc(100svh-4rem)] flex-col md:-mx-8 md:-my-10">
      <Suspense fallback={<RoadmapSkeleton />}>
        <Roadmap params={params} />
      </Suspense>
    </div>
  );
}

async function Roadmap({ params }: Pick<PageProps<"/roadmaps/[roadmapId]">, "params">) {
  const roadmap = findRoadmap((await params).roadmapId);
  if (!roadmap) notFound();
  return (
    <>
      <RoadmapHeader roadmap={roadmap} />
      <RoadmapCanvas roadmap={roadmap} availableIcons={availableIcons()} />
    </>
  );
}

/** The header's shape and an empty canvas while the roadmap streams in. */
function RoadmapSkeleton() {
  return (
    <>
      <div className="h-28 border-b bg-muted/30 motion-safe:animate-pulse" aria-hidden />
      <div className="flex-1" role="status">
        <span className="sr-only">Loading roadmap</span>
      </div>
    </>
  );
}

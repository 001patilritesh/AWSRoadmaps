import type { Metadata } from "next";
import { notFound } from "next/navigation";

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

/** Full screen below the top bar: the main area's padding is cancelled so the canvas fills it. */
export default async function RoadmapPage({ params }: PageProps<"/roadmaps/[roadmapId]">) {
  const roadmap = findRoadmap((await params).roadmapId);
  if (!roadmap) notFound();
  return (
    <div className="-mx-4 -my-8 flex h-[calc(100svh-4rem)] flex-col md:-mx-8 md:-my-10">
      <RoadmapHeader roadmap={roadmap} />
      <RoadmapCanvas roadmap={roadmap} availableIcons={availableIcons()} />
    </div>
  );
}

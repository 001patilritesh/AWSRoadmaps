import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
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

export default async function RoadmapPage({ params }: PageProps<"/roadmaps/[roadmapId]">) {
  const roadmap = findRoadmap((await params).roadmapId);
  if (!roadmap) notFound();
  return (
    <div className="mx-auto w-full max-w-7xl">
      <PageHeader title={`${roadmap.name} (${roadmap.code})`} description={roadmap.summary} />
      <RoadmapHeader roadmap={roadmap} />
      <RoadmapCanvas roadmap={roadmap} availableIcons={availableIcons()} />
    </div>
  );
}

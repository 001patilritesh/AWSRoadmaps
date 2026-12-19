import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { RoadmapList } from "@/features/roadmaps/components/roadmap-list";

export const metadata: Metadata = { title: "Roadmaps · AWS Roadmaps" };

export default function RoadmapsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader title="Roadmaps" description="Pick a certification and follow its map." />
      <RoadmapList />
    </div>
  );
}

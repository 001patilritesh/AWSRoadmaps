import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { ActivityCalendar } from "@/features/activity/components/activity-calendar";
import { CertificationLevels } from "@/features/roadmaps/components/certification-levels";

export const metadata: Metadata = { title: "Home · AWS Roadmaps" };

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        title="Your AWS roadmap"
        description="Every AWS certification, level by level. Open a ready roadmap, or help build one that is still wanted."
      />
      <ActivityCalendar />
      <CertificationLevels />
    </div>
  );
}

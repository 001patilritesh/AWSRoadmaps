import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";

import type { Roadmap } from "../schema";

/**
 * A slim bar above the canvas: the badge and exam, its domains and weights, and the official
 * page. The exam code wears the certification's theme color.
 */
export function RoadmapHeader({ roadmap }: { roadmap: Roadmap }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 border-b bg-background/60 px-4 py-3 backdrop-blur md:px-6 md:py-4">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/roadmaps"
          aria-label="All roadmaps"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
        </Link>
        <Image
          src={`/cert-badges/${roadmap.badge}`}
          alt=""
          width={44}
          height={44}
          unoptimized
          className="shrink-0 max-sm:hidden"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base leading-tight font-bold tracking-tight max-sm:line-clamp-2 sm:truncate md:text-xl">
              {roadmap.name}
            </h1>
            <Badge className="shrink-0 text-white" style={{ backgroundColor: roadmap.theme.color }}>
              {roadmap.code}
            </Badge>
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground max-sm:hidden">
            {roadmap.summary}
          </p>
        </div>
      </div>
      {/* One row that scrolls sideways on a phone, beside the exam link, so the canvas keeps the screen. */}
      <ul
        aria-label="Exam domains"
        className="flex [scrollbar-width:none] gap-1.5 max-sm:min-w-0 max-sm:flex-1 max-sm:basis-0 max-sm:overflow-x-auto sm:flex-wrap"
      >
        {roadmap.domains.map((domain) => (
          <li key={domain.id} className="shrink-0">
            <Badge variant="outline">
              {domain.name} · {domain.weight}%
            </Badge>
          </li>
        ))}
      </ul>
      <a
        href={roadmap.examGuideUrl}
        target="_blank"
        rel="noreferrer"
        className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline max-sm:size-9 max-sm:shrink-0 max-sm:justify-center max-sm:rounded-full max-sm:border"
      >
        <span className="max-sm:sr-only">Official exam page</span>{" "}
        <ExternalLinkIcon className="size-3.5" />
      </a>
    </div>
  );
}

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
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b bg-background/60 px-4 py-4 backdrop-blur md:px-6">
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
            <h1 className="truncate text-lg font-bold tracking-tight md:text-xl">{roadmap.name}</h1>
            <Badge className="text-white" style={{ backgroundColor: roadmap.theme.color }}>
              {roadmap.code}
            </Badge>
          </div>
          <p className="line-clamp-2 text-sm text-muted-foreground">{roadmap.summary}</p>
        </div>
      </div>
      <ul aria-label="Exam domains" className="flex flex-wrap gap-1.5">
        {roadmap.domains.map((domain) => (
          <li key={domain.id}>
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
        className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        Official exam page <ExternalLinkIcon className="size-3.5" />
      </a>
    </div>
  );
}

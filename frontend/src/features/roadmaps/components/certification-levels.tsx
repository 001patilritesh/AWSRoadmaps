import { cn } from "cn";
import { ArrowRightIcon, FileTextIcon, HammerIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { GitHubMark } from "@/components/github-mark";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { roadmapRequestUrl, SITE } from "@/lib/site";

import { CERTIFICATIONS, certificationsAt, READY_COUNT, type Certification } from "../catalog";
import { CERTIFICATION_LEVELS } from "../levels";

type CertificationLevelsProps = {
  /** Heading level of each level's title: h2 on Home, h3 inside a landing-page section. */
  headingLevel?: "h2" | "h3";
};

/**
 * Every AWS certification, level by level, with its official badge. Ready roadmaps link to
 * their map; the rest say they are looking for contributors and link to a pre-filled GitHub
 * issue and the official exam guide that a roadmap must follow.
 */
export function CertificationLevels({ headingLevel = "h2" }: CertificationLevelsProps) {
  const Heading = headingLevel;
  const cardHeading = headingLevel === "h2" ? "h3" : "h4";
  return (
    <div className="space-y-10">
      <ContributionBanner />
      {CERTIFICATION_LEVELS.map((level) => (
        <section key={level.id} aria-labelledby={`level-${level.id}`}>
          <div className="mb-4">
            <Heading id={`level-${level.id}`} className="text-xl font-semibold tracking-tight">
              {level.name}
            </Heading>
            <p className="text-sm text-muted-foreground">{level.summary}</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {certificationsAt(level.id).map((cert) => (
              <li key={cert.code}>
                <CertificationCard cert={cert} heading={cardHeading} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ContributionBanner() {
  const wanted = CERTIFICATIONS.length - READY_COUNT;
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-pretty">
        <strong className="font-semibold">
          {READY_COUNT} of {CERTIFICATIONS.length} roadmaps ready.
        </strong>{" "}
        <span className="text-muted-foreground">
          {wanted} certifications are looking for contributors: pick one and build its roadmap from
          the official exam guide.
        </span>
      </p>
      <a
        href={`${SITE.repoUrl}/blob/main/CONTRIBUTING.md`}
        className={buttonVariants({ variant: "outline", className: "shrink-0" })}
      >
        <GitHubMark className="size-4" />
        How to contribute
      </a>
    </div>
  );
}

type CertificationCardProps = { cert: Certification; heading: "h3" | "h4" };

function CertificationCard({ cert, heading: Title }: CertificationCardProps) {
  const { roadmap } = cert;
  return (
    <article
      className={cn(
        "flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-shadow",
        roadmap ? "border-t-4 border-t-(--cert) hover:shadow-md" : "border-dashed",
      )}
      style={roadmap ? { ["--cert" as string]: roadmap.theme.color } : undefined}
    >
      <div className="flex items-start gap-3">
        <Image
          src={`/cert-badges/${cert.badge}`}
          alt={`${cert.name} badge`}
          width={64}
          height={64}
          unoptimized
          className={cn("shrink-0", !roadmap && "opacity-80 saturate-[.85]")}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="font-mono">
              {cert.code}
            </Badge>
            {roadmap ? (
              <Badge className="bg-(--cert) text-white">Roadmap ready</Badge>
            ) : (
              <Badge variant="secondary">Wanted: contributors</Badge>
            )}
          </div>
          <Title className="leading-snug font-medium text-balance">{cert.name}</Title>
          <p className="text-xs text-muted-foreground">
            {cert.domains.length} exam domains{cert.note ? ` · ${cert.note}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        {roadmap ? (
          <Link href={`/roadmaps/${roadmap.id}`} className={buttonVariants({ size: "sm" })}>
            Open roadmap
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
        ) : (
          <a
            href={roadmapRequestUrl(cert.code, cert.name)}
            className={buttonVariants({ size: "sm", variant: "secondary" })}
          >
            <HammerIcon data-icon="inline-start" />
            Build this roadmap
          </a>
        )}
        <a
          href={cert.guideUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ size: "sm", variant: "ghost" })}
        >
          <FileTextIcon data-icon="inline-start" />
          Exam guide
        </a>
      </div>
    </article>
  );
}

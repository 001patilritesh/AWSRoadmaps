import { ArrowRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { GitHubMark } from "@/components/github-mark";
import { buttonVariants } from "@/components/ui/button";
import { Wallpaper } from "@/components/wallpaper";

export type HeroBadge = { src: string; alt: string };

export type HeroStat = { value: string; label: string };

type HeroProps = {
  repoUrl: string;
  /** Official certification badges, shown as a fan behind the headline. */
  badges: readonly HeroBadge[];
  stats: readonly HeroStat[];
};

/** The top of the landing page: what the project is, two calls to action and a few numbers. */
export function Hero({ repoUrl, badges, stats }: HeroProps) {
  return (
    <section className="relative isolate overflow-hidden">
      <Wallpaper position="absolute" />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-[1.15fr_1fr] md:py-24">
        <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2">
          <p className="mb-3 inline-flex rounded-full border bg-background/70 px-3 py-1 text-xs font-medium backdrop-blur">
            Free · Open source · Built from the official exam guides
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-balance md:text-5xl">
            Step-by-step roadmaps to every AWS certification
          </h1>
          <p className="mt-4 max-w-xl text-lg text-pretty text-muted-foreground">
            Follow the official syllabus of each exam service by service, practise in the AWS
            console with guided labs, and track your progress until exam day.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/register" className={buttonVariants({ size: "lg", className: "px-4" })}>
              Start learning free
              <ArrowRightIcon data-icon="inline-end" />
            </Link>
            <a
              href={repoUrl}
              className={buttonVariants({ size: "lg", variant: "outline", className: "px-4" })}
            >
              <GitHubMark className="size-4" />
              Star on GitHub
            </a>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-2 gap-4 sm:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                <dd className="text-2xl font-bold tracking-tight">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <BadgeFan badges={badges} />
      </div>
    </section>
  );
}

/** Badges in a loose honeycomb; purely decorative, so screen readers skip it. */
function BadgeFan({ badges }: { badges: readonly HeroBadge[] }) {
  return (
    <ul aria-hidden className="mx-auto grid max-w-sm grid-cols-3 gap-3 md:max-w-none">
      {badges.map((badge, index) => (
        <li
          key={badge.src}
          className={index % 3 === 1 ? "translate-y-10" : undefined}
          style={{ animationDelay: `${index * 60}ms` }}
        >
          <Image
            src={badge.src}
            alt=""
            width={140}
            height={140}
            unoptimized
            priority={index < 3}
            className="size-full drop-shadow-lg transition-transform motion-safe:hover:-translate-y-1 motion-safe:hover:rotate-2"
          />
        </li>
      ))}
    </ul>
  );
}

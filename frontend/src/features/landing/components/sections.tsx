import { BookOpenCheckIcon, FlaskConicalIcon, MapIcon, TrendingUpIcon } from "lucide-react";
import type { ReactNode } from "react";

import { GitHubMark } from "@/components/github-mark";
import { buttonVariants } from "@/components/ui/button";

import { FAQS, FEATURES } from "../content";

/** Claude Code commands that add this repository as a plugin marketplace and install the skill. */
const SKILL_INSTALL = [
  "/plugin marketplace add 001patilritesh/AWSRoadmaps",
  "/plugin install aws-roadmaps@aws-roadmaps",
].join("\n");

const FEATURE_ICONS = [MapIcon, FlaskConicalIcon, TrendingUpIcon, BookOpenCheckIcon] as const;

type SectionProps = {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
  className?: string;
};

/** One band of the landing page with its heading. */
export function Section({ id, title, lead, children, className }: SectionProps) {
  return (
    <section aria-labelledby={id} className={className}>
      <div className="mx-auto w-full max-w-6xl px-4 py-16">
        <h2 id={id} className="text-3xl font-bold tracking-tight text-balance">
          {title}
        </h2>
        {lead && <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">{lead}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export function FeatureGrid() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {FEATURES.map((feature, index) => {
        const Icon = FEATURE_ICONS[index % FEATURE_ICONS.length];
        return (
          <li key={feature.title} className="rounded-xl border bg-card p-5">
            <span className="mb-3 flex size-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            <h3 className="font-semibold">{feature.title}</h3>
            <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{feature.body}</p>
          </li>
        );
      })}
    </ul>
  );
}

type ContributePathsProps = { repoUrl: string };

/** The three ways to help, and the command that installs the lab-guide skill. */
export function ContributePaths({ repoUrl }: ContributePathsProps) {
  const paths = [
    {
      title: "Build a roadmap",
      body: "Pick a wanted certification, read its official exam guide, and describe its stages and services in one JSON file.",
      href: `${repoUrl}/blob/main/CONTRIBUTING.md#build-a-roadmap`,
    },
    {
      title: "Write a lab guide",
      body: "Install the aws-lab-guide-json skill in Claude Code so every lab has the same shape, then review and test it in the console.",
      href: `${repoUrl}/blob/main/CONTRIBUTING.md#write-a-lab-guide`,
    },
    {
      title: "Improve the code",
      body: "Next.js and FastAPI microservices with strict types and tests. Good first issues are labelled on GitHub.",
      href: `${repoUrl}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`,
    },
  ];
  return (
    <div className="space-y-6">
      <ul className="grid gap-4 md:grid-cols-3">
        {paths.map((path) => (
          <li key={path.title} className="flex flex-col rounded-xl border bg-card p-5">
            <h3 className="font-semibold">{path.title}</h3>
            <p className="mt-1.5 flex-1 text-sm text-pretty text-muted-foreground">{path.body}</p>
            <a
              href={path.href}
              className={buttonVariants({ variant: "link", className: "mt-3 self-start px-0" })}
            >
              Read how →
            </a>
          </li>
        ))}
      </ul>
      <div className="rounded-xl border bg-card p-5">
        <p className="text-sm font-medium">Install the lab-guide skill in Claude Code</p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
          <code>{SKILL_INSTALL}</code>
        </pre>
      </div>
      <a href={repoUrl} className={buttonVariants({ size: "lg", className: "px-4" })}>
        <GitHubMark className="size-4" />
        Contribute on GitHub
      </a>
    </div>
  );
}

export function FaqList() {
  return (
    <div className="divide-y rounded-xl border bg-card">
      {FAQS.map((faq) => (
        <details key={faq.question} className="group p-5">
          <summary className="cursor-pointer list-none font-medium marker:hidden">
            <span className="flex items-center justify-between gap-4">
              {faq.question}
              <span
                aria-hidden
                className="text-muted-foreground transition-transform group-open:rotate-45"
              >
                +
              </span>
            </span>
          </summary>
          <p className="mt-2 text-sm text-pretty text-muted-foreground">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

import { CircleCheckIcon, ClockIcon, CoinsIcon, GlobeIcon, GraduationCapIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { Lab, LabTask } from "../labs/schema";

import { InlineText } from "./inline-text";
import { LabArchitecture } from "./lab-architecture";
import { LabStep } from "./lab-step";

type LabGuideProps = { lab: Lab };

/**
 * A console-only hands-on lab, top to bottom: build, verify, break, observe, clean up. Static
 * markup only (no state or handlers): the lab editor shows it as the user's editable copy.
 */
export function LabGuide({ lab }: LabGuideProps) {
  return (
    <article className="space-y-6 text-sm">
      <header className="space-y-2">
        <h3 className="text-base font-semibold">{lab.title}</h3>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">
            <GraduationCapIcon aria-hidden /> {lab.level}
          </Badge>
          <Badge variant="secondary">
            <ClockIcon aria-hidden /> ~{lab.durationMinutes} min
          </Badge>
          <Badge variant="secondary">
            <GlobeIcon aria-hidden /> {lab.region}
          </Badge>
          <Badge variant="secondary">
            <CoinsIcon aria-hidden /> {lab.estimatedCost}
          </Badge>
        </div>
      </header>

      <Section title="Overview">
        <p>{lab.overview.build}</p>
        <h5 className="font-medium">What you&apos;ll learn</h5>
        <BulletList items={lab.overview.learn} />
        <SimpleTable
          head={["Service", "Role in this lab"]}
          rows={lab.overview.services.map((s) => [s.name, s.role])}
        />
      </Section>

      <Section title="Architecture">
        <LabArchitecture architecture={lab.architecture} />
      </Section>

      <Section title="Before you start">
        <BulletList items={lab.prerequisites} />
      </Section>

      {lab.tasks.map((task, i) => (
        <TaskSection key={task.id} task={task} number={i + 1} />
      ))}

      <Section title="Troubleshooting">
        <dl className="space-y-3">
          {lab.troubleshooting.map((item) => (
            <div key={item.symptom} className="rounded-lg border p-3">
              <dt className="font-medium">
                <InlineText text={item.symptom} />
              </dt>
              <dd className="mt-1 text-muted-foreground">
                <InlineText text={`Cause: ${item.cause}`} />
              </dd>
              <dd className="mt-1">
                <InlineText text={`Fix: ${item.fix}`} />
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Cleanup">
        <ol className="list-decimal space-y-3 pl-5">
          {lab.cleanup.map((step) => (
            <li key={step.text}>
              <LabStep step={step} />
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Cost">
        <SimpleTable
          head={["Service", "What you used", "Free tier", "Approx. cost"]}
          rows={lab.cost.map((c) => [c.service, c.usage, c.freeTier ? "Yes" : "No", c.cost])}
        />
      </Section>

      <Section title="Knowledge check">
        <div className="space-y-2">
          {lab.quiz.map((item) => (
            <details key={item.question} className="group rounded-lg border p-3">
              <summary className="cursor-pointer font-medium">
                <InlineText text={item.question} />
              </summary>
              <p className="mt-2 text-muted-foreground">
                <InlineText text={item.answer} />
              </p>
            </details>
          ))}
        </div>
      </Section>

      <Section title="Extensions">
        <BulletList items={lab.extensions} />
      </Section>
    </article>
  );
}

function TaskSection({ task, number }: { task: LabTask; number: number }) {
  return (
    <Section title={`Task ${number}: ${task.title}`}>
      <p>
        <span className="font-medium">Goal: </span>
        <InlineText text={task.goal} />
      </p>
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">Why: </span>
        <InlineText text={task.why} />
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        {task.steps.map((step) => (
          <li key={step.text}>
            <LabStep step={step} />
          </li>
        ))}
      </ol>
      <div className="flex gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
        <CircleCheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          <span className="font-medium">Verify: </span>
          <InlineText text={task.verify} />
        </p>
      </div>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h4 className="border-b pb-1 text-sm font-semibold">{title}</h4>
      {children}
    </section>
  );
}

function BulletList({ items }: { items: readonly string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>
          <InlineText text={item} />
        </li>
      ))}
    </ul>
  );
}

function SimpleTable({ head, rows }: { head: readonly string[]; rows: readonly string[][] }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {head.map((cell) => (
              <TableHead key={cell}>{cell}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row[0]}>
              {row.map((cell, i) => (
                <TableCell key={i} className="align-top whitespace-normal">
                  <InlineText text={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

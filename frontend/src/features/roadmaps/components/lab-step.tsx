import { CopyIcon, LightbulbIcon, NotebookPenIcon, TriangleAlertIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "cn";

import type { LabCallout, LabCode, LabStep as LabStepData } from "../labs/schema";

import { InlineText } from "./inline-text";

/** One console step: what to do, the values to enter, what to paste and what to remember. */
export function LabStep({ step }: { step: LabStepData }) {
  return (
    <div className="space-y-2">
      <p>
        <InlineText text={step.text} />
      </p>
      {step.fields && <FieldTable fields={step.fields} />}
      {step.code && <CodeBlock code={step.code} />}
      {step.callout && <Callout callout={step.callout} />}
    </div>
  );
}

function FieldTable({ fields }: { fields: NonNullable<LabStepData["fields"]> }) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-2/5">Field</TableHead>
            <TableHead>Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fields.map(({ field, value }) => (
            <TableRow key={field}>
              <TableCell className="align-top whitespace-normal">{field}</TableCell>
              <TableCell className="font-mono text-xs break-words whitespace-normal">
                {value}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * The guide is shown as an editable copy of this markup, so the copy button has no React handler:
 * `data-lab-copy` marks it, and the lab editor copies the `<pre>` next to it.
 */
function CodeBlock({ code }: { code: LabCode }) {
  return (
    <figure className="overflow-hidden rounded-lg border bg-muted/50">
      <figcaption className="flex items-center justify-between border-b px-3 py-1 text-xs text-muted-foreground">
        <span>{code.title ?? code.language}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          data-lab-copy=""
          contentEditable={false}
          aria-label={`Copy ${code.title ?? "code"}`}
        >
          <CopyIcon aria-hidden />
        </Button>
      </figcaption>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <code>{code.content}</code>
      </pre>
    </figure>
  );
}

const CALLOUTS = {
  note: {
    label: "Note this down",
    Icon: NotebookPenIcon,
    className: "border-primary bg-primary/5",
  },
  tip: { label: "Tip", Icon: LightbulbIcon, className: "border-muted-foreground/40 bg-muted/60" },
  warning: {
    label: "Watch out",
    Icon: TriangleAlertIcon,
    className: "border-destructive bg-destructive/5",
  },
} as const;

function Callout({ callout }: { callout: LabCallout }) {
  const { label, Icon, className } = CALLOUTS[callout.kind];
  return (
    <div className={cn("flex gap-2 rounded-r-lg border-l-4 px-3 py-2", className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-medium">{label}: </span>
        <InlineText text={callout.text} />
      </p>
    </div>
  );
}

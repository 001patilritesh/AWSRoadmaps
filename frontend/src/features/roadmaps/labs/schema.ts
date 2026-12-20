import { z } from "zod";

/**
 * The shape of one hands-on lab guide, `labs/<service-id>.json`, shown in the service drawer. Files are
 * written by the `aws-lab-guide-json` skill (.claude/skills/) and checked against this schema when they
 * load and in `registry.test.ts`. Strings may use two inline marks: `**bold**` and `` `code` ``.
 */

const id = z.string().regex(/^[a-z0-9-]+$/, "ids are lower-case letters, digits and dashes");
const text = z.string().min(1);

export const calloutSchema = z.strictObject({
  /** note: a value to write down for later; tip: a hint; warning: cost or a gotcha. */
  kind: z.enum(["note", "tip", "warning"]),
  text,
});

export const codeSchema = z.strictObject({
  language: z.enum(["json", "python", "javascript", "bash", "yaml", "sql", "text"]),
  title: text.optional(),
  content: text,
});

export const stepSchema = z.strictObject({
  text,
  /** Console field → value to enter. */
  fields: z
    .array(z.strictObject({ field: text, value: text }))
    .min(1)
    .optional(),
  code: codeSchema.optional(),
  callout: calloutSchema.optional(),
});

export const taskSchema = z.strictObject({
  id,
  title: text,
  goal: text,
  why: text,
  steps: z.array(stepSchema).min(1),
  /** Where to look in the console and what the learner should see. */
  verify: text,
});

const nodeSchema = z.strictObject({
  id,
  label: text,
  /** File name (without .svg) in public/aws-icons/; none for the learner, the internet, … */
  icon: id.optional(),
  /** The picture in the drawn diagram: a `diagrams` class, e.g. "aws.network.InternetGateway". */
  diagramIcon: z
    .string()
    .regex(/^[a-z]+(\.[a-z0-9_]+)+\.[A-Za-z0-9]+$/, "a diagrams class like aws.network.Nacl")
    .optional(),
  /** Boxes around the node in the diagram, outermost first (cloud, VPC, subnet). */
  group: z.array(text).optional(),
});

const flowSchema = z.strictObject({
  from: id,
  to: id,
  label: text,
  kind: z.enum(["data", "failure", "logs"]).default("data"),
});

export const labSchema = z
  .strictObject({
    /** The service's id in the roadmaps, and the file name. */
    service: id,
    title: text,
    level: z.enum(["beginner", "intermediate", "advanced"]),
    durationMinutes: z.number().int().positive(),
    estimatedCost: text,
    region: z.string().regex(/^[a-z]{2}(-[a-z]+)+-\d$/, "an AWS region code like us-east-1"),
    overview: z.strictObject({
      build: text,
      learn: z.array(text).min(1),
      services: z.array(z.strictObject({ name: text, role: text })).min(1),
    }),
    architecture: z.strictObject({
      /** The diagram drawn by scripts/draw_lab_diagram.py, under public/. */
      image: z
        .strictObject({
          src: z.string().regex(/^\/labs\/[a-z0-9-]+\/[a-z0-9-]+\.png$/, "/labs/<service>/x.png"),
          alt: text,
        })
        .optional(),
      nodes: z.array(nodeSchema).min(2),
      /** Hops in data-flow order; the drawer numbers them. */
      flow: z.array(flowSchema).min(1),
    }),
    prerequisites: z.array(text).min(1),
    tasks: z.array(taskSchema).min(1),
    troubleshooting: z.array(z.strictObject({ symptom: text, cause: text, fix: text })).min(1),
    cleanup: z.array(stepSchema).min(1),
    cost: z
      .array(z.strictObject({ service: text, usage: text, freeTier: z.boolean(), cost: text }))
      .min(1),
    quiz: z.array(z.strictObject({ question: text, answer: text })).min(3),
    extensions: z.array(text).min(1),
  })
  .superRefine((lab, ctx) => {
    const nodeIds = new Set(lab.architecture.nodes.map((node) => node.id));
    lab.architecture.flow.forEach((hop, i) => {
      for (const end of [hop.from, hop.to].filter((nodeId) => !nodeIds.has(nodeId))) {
        ctx.addIssue({
          code: "custom",
          path: ["architecture", "flow", i],
          message: `Unknown node "${end}"`,
        });
      }
    });
    const taskIds = new Set<string>();
    lab.tasks.forEach((task, i) => {
      if (taskIds.has(task.id)) {
        ctx.addIssue({ code: "custom", path: ["tasks", i], message: `Task "${task.id}" twice` });
      }
      taskIds.add(task.id);
    });
  });

export type Lab = z.infer<typeof labSchema>;
export type LabTask = z.infer<typeof taskSchema>;
export type LabStep = z.infer<typeof stepSchema>;
export type LabCallout = z.infer<typeof calloutSchema>;
export type LabCode = z.infer<typeof codeSchema>;

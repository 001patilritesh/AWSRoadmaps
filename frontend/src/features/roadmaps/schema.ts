import { z } from "zod";

/**
 * The shape of one certification roadmap file in `data/<id>.json`. A new certification is a new
 * JSON file registered in `registry.ts`; nothing else changes. Files are checked against this
 * schema (and the cross-references below) when they load and in `registry.test.ts`.
 */

const id = z.string().regex(/^[a-z0-9-]+$/, "ids are lower-case letters, digits and dashes");
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "colors are #RRGGBB");

export const serviceSchema = z.object({
  id,
  name: z.string().min(1),
  category: id,
  /** File name (without .svg) in public/aws-icons/; a lettered tile is shown until it exists. */
  icon: id,
  /** Exam domains (ids from `domains`) this service is tested in. */
  domains: z.array(id).min(1),
  why: z.string().min(1),
  topics: z.array(z.string().min(1)).default([]),
});

export const stageSchema = z.object({
  id,
  title: z.string().min(1),
  summary: z.string().min(1),
  services: z.array(serviceSchema).min(1),
});

export const roadmapSchema = z
  .object({
    id,
    code: z.string().min(1),
    name: z.string().min(1),
    level: z.enum(["foundational", "associate", "professional", "specialty"]),
    summary: z.string().min(1),
    examGuideUrl: z.url(),
    /**
     * The official certification badge, a file in public/cert-badges/ (e.g. "dva-c03.png"). It
     * sits at the root of the roadmap, and every stage hangs from it.
     */
    badge: z.string().regex(/^[a-z0-9-]+\.(png|svg)$/, "a .png or .svg file name"),
    /** Colors taken from the badge, so each certification's roadmap wears its own theme. */
    theme: z.object({
      /** The badge face: stage milestones and the spine. */
      color: hexColor,
      /** The badge rim: highlights and the glow around the badge. */
      accent: hexColor,
    }),
    exam: z
      .object({
        questions: z.number().int().positive(),
        scoredQuestions: z.number().int().positive(),
        passingScore: z.number().int().positive(),
      })
      .optional(),
    domains: z.array(z.object({ id, name: z.string().min(1), weight: z.number().min(0).max(100) })),
    categories: z.record(id, z.object({ label: z.string().min(1), color: hexColor })),
    /** In learning order: each stage builds on the ones before it. */
    stages: z.array(stageSchema).min(1),
  })
  .superRefine((roadmap, ctx) => {
    const domainIds = new Set(roadmap.domains.map((d) => d.id));
    const seen = new Set<string>();
    roadmap.stages.forEach((stage, s) => {
      stage.services.forEach((service, i) => {
        const path = ["stages", s, "services", i];
        if (seen.has(service.id)) {
          ctx.addIssue({ code: "custom", path, message: `Service "${service.id}" appears twice` });
        }
        seen.add(service.id);
        if (!(service.category in roadmap.categories)) {
          ctx.addIssue({ code: "custom", path, message: `Unknown category "${service.category}"` });
        }
        for (const domain of service.domains.filter((d) => !domainIds.has(d))) {
          ctx.addIssue({ code: "custom", path, message: `Unknown domain "${domain}"` });
        }
      });
    });
  });

export type Roadmap = z.infer<typeof roadmapSchema>;
export type RoadmapStage = z.infer<typeof stageSchema>;
export type RoadmapService = z.infer<typeof serviceSchema>;

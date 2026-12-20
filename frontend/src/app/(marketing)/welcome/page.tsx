import type { Metadata } from "next";

import { Hero } from "@/features/landing/components/hero";
import {
  ContributePaths,
  FaqList,
  FeatureGrid,
  Section,
} from "@/features/landing/components/sections";
import { FAQS } from "@/features/landing/content";
import { buildLandingJsonLd, serializeJsonLd } from "@/features/landing/json-ld";
import { CERTIFICATIONS, READY_COUNT } from "@/features/roadmaps/catalog";
import { CertificationLevels } from "@/features/roadmaps/components/certification-levels";
import { LAB_SERVICE_IDS } from "@/features/roadmaps/labs/registry";
import { ROADMAPS } from "@/features/roadmaps/registry";
import { SITE } from "@/lib/site";

// src/proxy.ts serves this page at "/" to visitors who are not signed in.
export const metadata: Metadata = {
  title: { absolute: `${SITE.name}: ${SITE.tagline}` },
  description: SITE.description,
  alternates: { canonical: "/" },
};

const HERO_BADGES = ["dva-c03", "saa-c03", "clf-c02", "aif-c01", "sap-c03", "scs-c03"]
  .map((code) => CERTIFICATIONS.find((cert) => cert.code.toLowerCase() === code))
  .filter((cert) => cert !== undefined)
  .map((cert) => ({ src: `/cert-badges/${cert.badge}`, alt: cert.name }));

const SERVICE_COUNT = ROADMAPS.flatMap((r) => r.stages).reduce(
  (n, stage) => n + stage.services.length,
  0,
);

export default function LandingPage() {
  const stats = [
    { value: String(CERTIFICATIONS.length), label: "Certifications" },
    { value: String(SERVICE_COUNT), label: "Services mapped" },
    { value: String(LAB_SERVICE_IDS.length), label: "Hands-on labs" },
    { value: "100%", label: "Free & open" },
  ];
  return (
    <>
      <script
        type="application/ld+json"
        // Escaped by serializeJsonLd; the data is our own constants.
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildLandingJsonLd(SITE, FAQS)) }}
      />
      <Hero repoUrl={SITE.repoUrl} badges={HERO_BADGES} stats={stats} />
      <Section
        id="features"
        title="Everything you need between you and the badge"
        lead="A roadmap tells you what to learn and in what order. A lab makes you do it. Progress keeps you going."
      >
        <FeatureGrid />
      </Section>
      <Section
        id="certifications"
        title="Every AWS certification, one roadmap each"
        lead={`${READY_COUNT} ready to follow today. The rest are open for the community to build, each from its official AWS exam guide.`}
        className="border-y bg-muted/30"
      >
        <CertificationLevels headingLevel="h3" />
      </Section>
      <Section
        id="contribute"
        title="Built in the open. Help build the next roadmap."
        lead="Every roadmap is a JSON file and every lab is a JSON file, checked by a schema and tests. If you have passed an AWS exam, or are studying for one, you can add the map you wish you had."
      >
        <ContributePaths repoUrl={SITE.repoUrl} />
      </Section>
      <Section id="faq" title="Questions" className="border-t bg-muted/30">
        <FaqList />
      </Section>
    </>
  );
}

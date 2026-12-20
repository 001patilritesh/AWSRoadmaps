import type { Faq } from "./content";

/** What the structured data needs to know about the site. */
export type SiteFacts = {
  name: string;
  description: string;
  url: string;
  repoUrl: string;
  license: string;
};

/**
 * Schema.org structured data for the landing page (a `@graph` of WebSite, the open-source code
 * and the FAQ), so search engines can show the site name, the FAQ and the repository.
 */
export function buildLandingJsonLd(site: SiteFacts, faqs: readonly Faq[]): object {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        name: site.name,
        url: `${site.url}/`,
        description: site.description,
        inLanguage: "en",
      },
      {
        "@type": "SoftwareSourceCode",
        name: site.name,
        description: site.description,
        codeRepository: site.repoUrl,
        license: `https://opensource.org/licenses/${site.license}`,
        programmingLanguage: ["TypeScript", "Python"],
        isAccessibleForFree: true,
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      },
    ],
  };
}

/**
 * JSON for a `<script type="application/ld+json">`: `<` is escaped so text in the data can never
 * close the script tag.
 */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

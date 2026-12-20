import type { MetadataRoute } from "next";

import { SITE } from "@/lib/site";

/** Only the pages a signed-out visitor can open; the rest redirect to sign-in. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE.url}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/register`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE.url}/login`, changeFrequency: "yearly", priority: 0.3 },
  ];
}

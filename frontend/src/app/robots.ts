import type { MetadataRoute } from "next";

import { SITE } from "@/lib/site";

/** Crawlers may read the public pages; signed-in pages and the BFF's APIs are off limits. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/account", "/roadmaps", "/verify-email", "/forgot-password"],
      },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}

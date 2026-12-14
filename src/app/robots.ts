import type { MetadataRoute } from "next";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/sitemap-index.xml", "/sitemap-0.xml"],
        disallow: ["/api/", "/admin/", "/_next/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap-index.xml"),
    host: new URL(siteConfig.url).host,
  };
}

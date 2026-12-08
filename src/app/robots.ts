import type { MetadataRoute } from "next";
import { getSiteConfig } from "@/lib/server/siteConfig";
import { absoluteUrl, siteConfig } from "@/lib/site";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { seo } = await getSiteConfig();
  if (!seo.robotsIndex) {
    return { rules: [{ userAgent: "*", disallow: "/" }], host: siteConfig.url };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/admin"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: siteConfig.url,
  };
}

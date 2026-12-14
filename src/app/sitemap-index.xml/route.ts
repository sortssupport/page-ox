import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-static";

const SITE_LAST_UPDATED = "2026-12-08";

export function GET() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${absoluteUrl("/sitemap-0.xml")}</loc>
    <lastmod>${SITE_LAST_UPDATED}</lastmod>
  </sitemap>
</sitemapindex>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}

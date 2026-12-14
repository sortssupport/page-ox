import { isToolEnabled } from "@/lib/admin/config";
import { DEFAULT_ADMIN_CONFIG } from "@/lib/admin/defaults";
import { getAllBlogPosts } from "@/lib/blog/posts";
import { absoluteUrl } from "@/lib/site";
import { ALL_TOOLS } from "@/lib/tools";

export const dynamic = "force-static";

const SITE_LAST_UPDATED = "2026-12-08";

const STATIC_PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "/about/", priority: 0.5, changeFrequency: "yearly" },
  { path: "/contact/", priority: 0.4, changeFrequency: "yearly" },
  { path: "/faq/", priority: 0.6, changeFrequency: "monthly" },
  { path: "/privacy/", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms/", priority: 0.3, changeFrequency: "yearly" },
  { path: "/disclaimer/", priority: 0.3, changeFrequency: "yearly" },
];

function ensureTrailingSlash(path: string): string {
  if (path === "/") return "/";
  return path.endsWith("/") ? path : `${path}/`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function GET() {
  const config = DEFAULT_ADMIN_CONFIG;
  const posts = getAllBlogPosts();

  const entries = [
    { url: absoluteUrl("/"), lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/tools/"), lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly", priority: 0.9 },
    ...ALL_TOOLS.filter((tool) => isToolEnabled(config, tool.id) && !config.seo.tools[tool.id]?.noindex).map((tool) => ({
      url: absoluteUrl(ensureTrailingSlash(tool.href)),
      lastModified: SITE_LAST_UPDATED,
      changeFrequency: "monthly",
      priority: tool.popular ? 0.9 : 0.8,
    })),
    ...STATIC_PAGES.map((page) => ({
      url: absoluteUrl(ensureTrailingSlash(page.path)),
      lastModified: SITE_LAST_UPDATED,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    { url: absoluteUrl("/blog/"), lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((post) => ({
      url: absoluteUrl(ensureTrailingSlash(`/blog/${post.slug}`)),
      lastModified: post.date.slice(0, 10),
      changeFrequency: "monthly",
      priority: 0.6,
    })),
  ];

  const seen = new Set<string>();
  const uniqueEntries = entries.filter((entry) => {
    if (seen.has(entry.url)) return false;
    seen.add(entry.url);
    return true;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniqueEntries
  .map(
    (entry) => `  <url>
    <loc>${escapeXml(entry.url)}</loc>
    <lastmod>${escapeXml(entry.lastModified)}</lastmod>
    <changefreq>${entry.changeFrequency}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}

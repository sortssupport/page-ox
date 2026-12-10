import { isToolEnabled } from "@/lib/admin/config";
import { DEFAULT_ADMIN_CONFIG } from "@/lib/admin/defaults";
import { getAllBlogPosts } from "@/lib/blog/posts";
import { absoluteUrl } from "@/lib/site";
import { ALL_TOOLS } from "@/lib/tools";

type ChangeFrequency = "weekly" | "monthly" | "yearly";

export interface SitemapEntry {
  url: string;
  lastModified: string;
  changeFrequency: ChangeFrequency;
  priority: number;
}

// Dates of the last significant content change. Sitemaps are prerendered, so never use the
// build time here - bump these when the corresponding pages actually change.
const STATIC_PAGES_UPDATED = "2026-12-08";
const TOOL_PAGES_UPDATED = "2026-12-10";

const STATIC_PAGES: { path: string; priority: number; changeFrequency: ChangeFrequency }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/tools", priority: 0.9, changeFrequency: "weekly" },
  { path: "/about", priority: 0.5, changeFrequency: "yearly" },
  { path: "/contact", priority: 0.4, changeFrequency: "yearly" },
  { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/disclaimer", priority: 0.3, changeFrequency: "yearly" },
];

export function getPageEntries(): SitemapEntry[] {
  return STATIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: STATIC_PAGES_UPDATED,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}

export function getToolEntries(): SitemapEntry[] {
  const config = DEFAULT_ADMIN_CONFIG;
  return ALL_TOOLS.filter((tool) => isToolEnabled(config, tool.id) && !config.seo.tools[tool.id]?.noindex).map(
    (tool) => ({
      url: absoluteUrl(tool.href),
      lastModified: TOOL_PAGES_UPDATED,
      changeFrequency: "monthly",
      priority: tool.popular ? 0.9 : 0.8,
    }),
  );
}

export function getBlogEntries(): SitemapEntry[] {
  const posts = getAllBlogPosts();
  const latest = posts.map((post) => post.date).sort().at(-1) ?? STATIC_PAGES_UPDATED;
  return [
    { url: absoluteUrl("/blog"), lastModified: latest, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: post.date,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}

export const CHILD_SITEMAPS = [
  { path: "/sitemap-pages.xml", entries: getPageEntries },
  { path: "/sitemap-pdf-tools.xml", entries: getToolEntries },
  { path: "/sitemap-blog.xml", entries: getBlogEntries },
] as const;

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const XML_HEADERS = { "Content-Type": "application/xml; charset=utf-8" };

export function urlsetResponse(entries: SitemapEntry[]): Response {
  const body = entries
    .map(
      (e) =>
        `<url>\n<loc>${escapeXml(e.url)}</loc>\n<lastmod>${e.lastModified}</lastmod>\n<changefreq>${e.changeFrequency}</changefreq>\n<priority>${e.priority}</priority>\n</url>`,
    )
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    { headers: XML_HEADERS },
  );
}

export function sitemapIndexResponse(): Response {
  const body = CHILD_SITEMAPS.map(({ path, entries }) => {
    const lastmod = entries()
      .map((e) => e.lastModified)
      .sort()
      .at(-1);
    return `<sitemap>\n<loc>${escapeXml(absoluteUrl(path))}</loc>${lastmod ? `\n<lastmod>${lastmod}</lastmod>` : ""}\n</sitemap>`;
  }).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`,
    { headers: XML_HEADERS },
  );
}

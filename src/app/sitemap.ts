import type { MetadataRoute } from "next";
import { isToolEnabled } from "@/lib/admin/config";
import { getAllBlogPosts } from "@/lib/blog/posts";
import { DEFAULT_ADMIN_CONFIG } from "@/lib/admin/defaults";
import { absoluteUrl } from "@/lib/site";
import { ALL_TOOLS } from "@/lib/tools";

export const dynamic = "force-static";

// Fixed date: the sitemap is prerendered, so avoid reading the current time.
const SITE_LAST_UPDATED = new Date("2026-12-08T00:00:00Z");

const STATIC_PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "/about", priority: 0.5, changeFrequency: "yearly" },
  { path: "/contact", priority: 0.4, changeFrequency: "yearly" },
  { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/disclaimer", priority: 0.3, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const config = DEFAULT_ADMIN_CONFIG;
  const posts = getAllBlogPosts();
  return [
    { url: absoluteUrl("/"), lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/tools"), lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly", priority: 0.9 },
    ...ALL_TOOLS.filter((tool) => isToolEnabled(config, tool.id) && !config.seo.tools[tool.id]?.noindex).map((tool) => ({
      url: absoluteUrl(tool.href),
      lastModified: SITE_LAST_UPDATED,
      changeFrequency: "monthly" as const,
      priority: tool.popular ? 0.9 : 0.8,
    })),
    ...STATIC_PAGES.map((page) => ({
      url: absoluteUrl(page.path),
      lastModified: SITE_LAST_UPDATED,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    { url: absoluteUrl("/blog"), lastModified: SITE_LAST_UPDATED, changeFrequency: "weekly", priority: 0.7 },
    ...posts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: new Date(`${post.date}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}

import { getPublishedPosts } from "@/lib/admin/config";
import type { BlogPost } from "@/lib/admin/types";
import { BLOG_POSTS, type BlogPostEntry } from "@/lib/blog/posts";
import { getSiteConfig } from "./siteConfig";

function fromAdminPost(post: BlogPost): BlogPostEntry {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    content: post.content,
    date: post.createdAt.slice(0, 10),
    tags: post.tags,
    author: post.author,
    relatedTools: [],
  };
}

/** Built-in articles plus posts published in the admin panel, newest first. Built-in slugs win. */
export async function getSiteBlogPosts(): Promise<BlogPostEntry[]> {
  const config = await getSiteConfig();
  const builtInSlugs = new Set(BLOG_POSTS.map((p) => p.slug));
  const adminPosts = getPublishedPosts(config)
    .filter((p) => !builtInSlugs.has(p.slug))
    .map(fromAdminPost);
  return [...BLOG_POSTS, ...adminPosts].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getSiteBlogPost(slug: string): Promise<BlogPostEntry | undefined> {
  return (await getSiteBlogPosts()).find((p) => p.slug === slug);
}

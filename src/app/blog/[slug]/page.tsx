import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { AdSlot } from "@/components/ads/AdSlot";
import { PostContent } from "@/components/blog/PostContent";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatPostDate, getReadingMinutes } from "@/lib/blog/posts";
import { getSiteBlogPost, getSiteBlogPosts } from "@/lib/server/blog";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { getToolBySlug } from "@/lib/tools";

type Params = { slug: string };

/**
 * Articles published from the admin panel after the build are rendered on first request. The root
 * layout reads the pathname in client components (header, banners, footer), so let this route block
 * on that request instead of failing instant-navigation validation; pre-built articles stay static.
 */
export const instant = false;

export async function generateStaticParams(): Promise<Params[]> {
  return (await getSiteBlogPosts()).map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getSiteBlogPost(slug);
  if (!post) return { title: "Article not found", robots: { index: false } };

  return {
    title: post.title,
    description: post.excerpt,
    keywords: post.tags,
    authors: [{ name: post.author }],
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: `/blog/${post.slug}`,
      publishedTime: post.date,
      authors: [post.author],
      tags: post.tags,
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.excerpt },
  };
}

export default function BlogPostPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense
      fallback={
        <div className="container-page max-w-3xl py-20" aria-busy="true">
          <div className="h-8 w-2/3 animate-pulse rounded-lg bg-surface-strong" />
          <div className="mt-6 h-4 w-full animate-pulse rounded bg-surface-strong" />
          <div className="mt-3 h-4 w-5/6 animate-pulse rounded bg-surface-strong" />
        </div>
      }
    >
      <BlogPostContent params={params} />
    </Suspense>
  );
}

async function BlogPostContent({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const posts = await getSiteBlogPosts();
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();

  const related = post.relatedTools.map((s) => getToolBySlug(s)).filter((t) => t !== undefined);
  const more = posts
    .filter((p) => p.slug !== post.slug)
    .slice(0, 2);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.excerpt,
          datePublished: post.date,
          dateModified: post.date,
          author: { "@type": "Organization", name: post.author },
          publisher: { "@type": "Organization", name: siteConfig.name, url: absoluteUrl("/") },
          mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
          keywords: post.tags.join(", "),
        }}
      />

      <article>
        <header className="border-b border-border bg-surface bg-grid-fade">
          <div className="container-page max-w-4xl py-10 sm:py-14">
            <Breadcrumbs items={[{ label: "Blog", href: "/blog" }, { label: post.title }]} />
            <div className="mt-6 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <Badge key={tag}>{tag}</Badge>
              ))}
            </div>
            <h1 className="mt-4 text-3xl font-extrabold text-navy sm:text-5xl">{post.title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-muted">{post.excerpt}</p>
            <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span>By {post.author}</span>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />
                {getReadingMinutes(post)} min read
              </span>
            </p>
          </div>
        </header>

        <div className="container-page max-w-3xl py-10 sm:py-14">
          <AdSlot id="blog-article-top" className="mb-10" />
          <PostContent content={post.content} middle={<AdSlot id="blog-article-middle" className="my-4" />} />
          <AdSlot id="blog-article-bottom" className="mt-12" />

          {related.length > 0 && (
            <section aria-labelledby="related-tools" className="mt-12 rounded-2xl border border-border bg-surface p-6">
              <h2 id="related-tools" className="text-lg font-extrabold text-navy">
                Try these free tools
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {related.map((tool) => (
                  <li key={tool.id}>
                    <Link
                      href={tool.href}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-white px-4 py-2 text-sm font-semibold text-navy transition-colors hover:border-blue hover:bg-blue-soft hover:text-blue-dark"
                    >
                      {tool.name}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {more.length > 0 && (
            <section aria-labelledby="more-posts" className="mt-12">
              <h2 id="more-posts" className="text-lg font-extrabold text-navy">
                Keep reading
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {more.map((p) => (
                  <Card key={p.slug} as="article" interactive padding="sm" className="relative">
                    <h3 className="text-base font-bold text-navy">
                      <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 hover:text-blue-dark">
                        {p.title}
                      </Link>
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm text-muted">{p.excerpt}</p>
                  </Card>
                ))}
              </div>
            </section>
          )}

          <div className="mt-10">
            <Button href="/blog" variant="outline" leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}>
              All articles
            </Button>
          </div>
        </div>
      </article>
    </>
  );
}

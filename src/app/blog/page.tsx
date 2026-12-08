import type { Metadata } from "next";
import { Fragment } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatPostDate, getReadingMinutes } from "@/lib/blog/posts";
import { getSiteBlogPosts } from "@/lib/server/blog";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Blog - PDF Tips, Guides and Privacy",
  description: `Practical guides for working with PDFs: compressing, merging, splitting and converting files, plus privacy tips from the ${siteConfig.name} team.`,
  alternates: { canonical: "/blog" },
  openGraph: { title: `Blog - ${siteConfig.name}`, url: "/blog", type: "website" },
};

export default async function BlogIndexPage() {
  const posts = await getSiteBlogPosts();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: `${siteConfig.name} Blog`,
          url: absoluteUrl("/blog"),
          blogPost: posts.map((p) => ({
            "@type": "BlogPosting",
            headline: p.title,
            datePublished: p.date,
            url: absoluteUrl(`/blog/${p.slug}`),
          })),
        }}
      />
      <PageShell
        eyebrow="Blog"
        title="PDF tips, guides and privacy"
        intro="Short, practical articles to help you get more out of your PDF files."
        breadcrumbs={[{ label: "Blog" }]}
        width="wide"
        adPage="blog"
      >
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, index) => (
            <Fragment key={post.slug}>
              {index === 1 && (
                <div className="md:col-span-2 lg:col-span-3">
                  <AdSlot id="blog-middle" />
                </div>
              )}
              <Card
                as="article"
                interactive
                padding="none"
                className={`relative flex flex-col ${index === 0 ? "md:col-span-2 lg:col-span-3" : ""}`}
              >
                <div className="flex flex-1 flex-col p-6 sm:p-7">
                  <div className="flex flex-wrap items-center gap-2">
                    {post.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag}>{tag}</Badge>
                    ))}
                  </div>
                  <h2 className={`mt-4 font-extrabold text-navy ${index === 0 ? "text-3xl" : "text-xl"}`}>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="after:absolute after:inset-0 after:rounded-2xl hover:text-blue-dark"
                    >
                      {post.title}
                    </Link>
                  </h2>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted sm:text-base">{post.excerpt}</p>
                  <div className="mt-5 flex items-center justify-between text-sm text-muted">
                    <span className="flex items-center gap-3">
                      <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" aria-hidden="true" />
                        {getReadingMinutes(post)} min read
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue" aria-hidden="true">
                      Read <ArrowRight className="size-4" />
                    </span>
                  </div>
                </div>
              </Card>
            </Fragment>
          ))}
        </div>
      </PageShell>
    </>
  );
}

import type { Metadata } from "next";
import { Fragment } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatPostDate, getAllBlogPosts, getReadingMinutes } from "@/lib/blog/posts";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "PDF Guides and Tips for Better Document Work",
  description: `Practical PDF guides for compressing, merging, splitting and converting documents, with browser-based privacy tips and clear steps from the ${siteConfig.name} team.`,
  alternates: { canonical: "/blog" },
  openGraph: { title: `Blog - ${siteConfig.name}`, url: "/blog", type: "website" },
};

export default function BlogIndexPage() {
  const posts = getAllBlogPosts();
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

        <section className="mt-14 rounded-2xl border border-border bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-navy sm:text-2xl">
            About the {siteConfig.name} PDF Guides
          </h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-navy-soft sm:text-base">
            <p>
              Our editorial guides are written to help students, professionals, and teams handle everyday PDF tasks
              without sacrificing privacy or document quality. Each article walks through practical workflows—from
              choosing the right compression level for email attachments to verifying whether an online PDF tool
              processes files locally in your browser or uploads them to a remote server.
            </p>
            <p>
              Every workflow covered here can be completed directly on {siteConfig.name} using our free, client-side
              PDF tools. Whether you need to merge multiple reports, extract specific pages, convert scans to editable
              text, or prepare print-ready documents, our guides explain the trade-offs so you get clean, predictable
              results every time.
            </p>
            <p>
              Because {siteConfig.name} runs inside your browser without uploading files to external servers, you can
              apply these techniques to confidential contracts, invoices, academic papers, and personal records with
              confidence. Bookmark this page for step-by-step tutorials on compression ratios, page ordering,
              searchable OCR, and safe document sharing across desktop and mobile devices.
            </p>
          </div>
        </section>
      </PageShell>
    </>
  );
}

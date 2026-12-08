import type { ReactNode } from "react";
import Link from "next/link";
import { Lock, ShieldCheck, Zap } from "lucide-react";
import type { ToolDefinition } from "@/lib/tools";
import { TOOL_CATEGORIES } from "@/lib/tools";
import { getAllBlogPosts, getBlogPost } from "@/lib/blog/posts";
import { cn } from "@/lib/utils";
import { AdSlot } from "@/components/ads/AdSlot";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { ToolJsonLd } from "@/components/seo/JsonLd";
import { Card } from "@/components/ui/Card";
import { RelatedTools } from "./RelatedTools";
import { ToolIcon } from "./ToolIcon";

interface ToolShellProps {
  tool: ToolDefinition;
  /** The interactive tool UI: uploader, settings, process button and results. */
  children: ReactNode;
  /** Optional long-form content under the tool (how-to steps, FAQ, SEO article). */
  content?: ReactNode;
  /** Override the page heading / intro (defaults to tool name + description). */
  title?: string;
  description?: string;
  /** Hide the desktop sidebar (privacy notes + ads). */
  hideSidebar?: boolean;
  className?: string;
}

/**
 * Shared page wrapper for every tool page.
 *
 * Four ad placements per tool (see lib/ads/slots.ts): below the tool card, in the desktop sidebar,
 * after the guide, and under related tools - never above, inside, or between the upload and
 * processing steps.
 */
export function ToolShell({ tool, children, content, title, description, hideSidebar, className }: ToolShellProps) {
  const category = TOOL_CATEGORIES.find((c) => c.id === tool.category);
  const relatedGuides = getAllBlogPosts().filter((post) => post.relatedTools.includes(tool.id)).slice(0, 2);
  const privacyGuide = getBlogPost("are-online-pdf-tools-safe-your-privacy-checklist");
  const guidePosts = [
    ...relatedGuides,
    ...(privacyGuide && !relatedGuides.some((post) => post.slug === privacyGuide.slug) ? [privacyGuide] : []),
  ].slice(0, 2);

  return (
    <div className={cn("container-page py-8 sm:py-12", className)}>
      <ToolJsonLd tool={tool} />

      <header className="mx-auto max-w-3xl text-center animate-slide-up">
        <Breadcrumbs
          className="mb-6 flex justify-center"
          items={[
            { label: "All Tools", href: "/tools" },
            ...(category ? [{ label: category.name }] : []),
            { label: tool.name },
          ]}
        />
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-blue-soft text-blue">
          <ToolIcon name={tool.icon} className="size-7" />
        </span>
        <h1 className="text-3xl font-extrabold text-navy sm:text-4xl">{title ?? tool.name}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{description ?? tool.shortDescription}</p>
      </header>

      <div className={cn("mt-8 grid gap-8 sm:mt-10", !hideSidebar && "lg:grid-cols-[minmax(0,1fr)_20rem]")}>
        <section aria-label={`${tool.name} tool`} className="min-w-0 animate-slide-up animate-delay-1">
          <Card padding="lg" className="shadow-lift">
            {children}
          </Card>
          <AdSlot id={`${tool.id}-below-tool`} className="mt-12" />
          {content && <div className="mt-10">{content}</div>}
          <section aria-labelledby="related-guides-heading" className="mt-10">
            <h2 id="related-guides-heading" className="text-2xl font-bold text-navy">
              Helpful PDF guides
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {guidePosts.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="rounded-xl border border-border bg-white p-4 font-semibold text-navy transition-colors hover:border-blue hover:text-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
                >
                  {post.title}
                  <span className="mt-2 block text-sm font-normal text-muted">Read the guide</span>
                </Link>
              ))}
            </div>
          </section>
          <AdSlot id={`${tool.id}-after-content`} className="mt-10" />
        </section>

        {!hideSidebar && (
          <aside aria-label="About this tool" className="hidden space-y-6 lg:block">
            <div className="sticky top-24 space-y-6">
              <Card padding="md" className="bg-surface shadow-none">
                <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Private by design</h2>
                <ul className="mt-4 space-y-3 text-sm text-navy-soft">
                  <li className="flex gap-3">
                    <Lock className="mt-0.5 size-4.5 shrink-0 text-blue" aria-hidden="true" />
                    Files are processed in your browser and are never uploaded.
                  </li>
                  <li className="flex gap-3">
                    <Zap className="mt-0.5 size-4.5 shrink-0 text-blue" aria-hidden="true" />
                    No sign-up, no watermarks, no waiting in a queue.
                  </li>
                  <li className="flex gap-3">
                    <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-blue" aria-hidden="true" />
                    Close the tab and everything is gone.
                  </li>
                </ul>
              </Card>
              <AdSlot id={`${tool.id}-sidebar`} />
            </div>
          </aside>
        )}
      </div>

      <div className="mt-14 grid gap-8 lg:mt-16">
        <RelatedTools currentId={tool.id} />
        <AdSlot id={`${tool.id}-bottom`} />
      </div>
    </div>
  );
}

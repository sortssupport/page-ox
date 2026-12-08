"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEnabledPopularTools, useEnabledTools } from "@/lib/enabledTools";
import { ToolCard } from "@/components/tools/ToolCard";
import type { ToolId } from "@/lib/tools";

interface PopularToolsProps {
  /** Admin-selected tools, in order. When empty, the tools marked as popular are shown. */
  featuredTools?: readonly ToolId[];
  ctaLabel?: string;
}

export function PopularTools({ featuredTools = [], ctaLabel = "View all tools" }: PopularToolsProps) {
  const popular = useEnabledPopularTools();
  const enabled = useEnabledTools();
  const featured = featuredTools
    .map((id) => enabled.find((tool) => tool.id === id))
    .filter((tool) => tool !== undefined);
  const tools = featured.length > 0 ? featured : popular;
  if (tools.length === 0) return null;

  return (
    <section aria-labelledby="popular-heading" className="container-page py-14 sm:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="popular-heading" className="text-3xl font-extrabold text-navy sm:text-4xl">
            Popular PDF tools
          </h2>
          <p className="mt-2 max-w-xl text-base text-muted">The tools most people reach for first.</p>
        </div>
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue transition-colors hover:text-blue-dark"
        >
          {ctaLabel || "View all tools"}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <li key={tool.id}>
            <ToolCard tool={tool} />
          </li>
        ))}
      </ul>
    </section>
  );
}

"use client";

import { Fragment } from "react";
import { TOOL_CATEGORIES, type ToolCategory } from "@/lib/tools";
import { useEnabledToolsByCategory } from "@/lib/enabledTools";
import { AdSlot } from "@/components/ads/AdSlot";
import { ToolCard } from "@/components/tools/ToolCard";

interface AllToolsGridProps {
  /** Show the section heading (hide on the dedicated /tools page that has its own h1). */
  showHeading?: boolean;
}

function CategoryBlock({
  categoryId,
  categoryName,
  categoryDescription,
}: {
  categoryId: ToolCategory;
  categoryName: string;
  categoryDescription: string;
}) {
  const tools = useEnabledToolsByCategory(categoryId);
  if (tools.length === 0) return null;

  return (
    <div aria-labelledby={`category-${categoryId}`} role="group">
      <div className="mb-5">
        <h3 id={`category-${categoryId}`} className="text-xl font-bold text-navy">
          {categoryName}
        </h3>
        <p className="mt-1 text-sm text-muted">{categoryDescription}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tools.map((tool) => (
          <li key={tool.id}>
            <ToolCard tool={tool} compact />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AllToolsGrid({ showHeading = true }: AllToolsGridProps) {
  return (
    <section aria-labelledby="all-tools-heading" className="border-y border-border bg-surface">
      <div className="container-page py-14 sm:py-20">
        <div className={showHeading ? "mx-auto max-w-2xl text-center" : "sr-only"}>
          <h2 id="all-tools-heading" className="text-3xl font-extrabold text-navy sm:text-4xl">
            Every tool you need
          </h2>
          <p className="mt-3 text-base text-muted">
            Manage, convert, edit and extract from PDFs without installing anything.
          </p>
        </div>

        <div className="mt-10 space-y-12">
          {TOOL_CATEGORIES.map((category, index) => (
            <Fragment key={category.id}>
              <CategoryBlock
                categoryId={category.id}
                categoryName={category.name}
                categoryDescription={category.description}
              />
              {index === 0 && <AdSlot id="home-between-tools" />}
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEnabledToolIds } from "@/lib/enabledTools";
import { ALL_TOOLS, type ToolDefinition, type ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { ToolCard } from "./ToolCard";

interface RelatedToolsProps {
  /** Current tool id - excluded from the list; its category drives suggestions. */
  currentId?: ToolId;
  /** Explicit tools to show instead of automatic suggestions. */
  tools?: readonly ToolDefinition[];
  limit?: number;
  title?: string;
  className?: string;
}

export function getRelatedTools(
  currentId: ToolId | undefined,
  limit = 4,
  isAvailable: (tool: ToolDefinition) => boolean = () => true,
): ToolDefinition[] {
  const currentIndex = ALL_TOOLS.findIndex((t) => t.id === currentId);
  if (currentIndex < 0) return ALL_TOOLS.filter((t) => t.popular && isAvailable(t)).slice(0, limit);
  const current = ALL_TOOLS[currentIndex];
  // Walk the registry starting after the current tool (wrapping around) so every tool page links
  // to a different set of neighbours and all tools receive internal links.
  const rotated = [...ALL_TOOLS.slice(currentIndex + 1), ...ALL_TOOLS.slice(0, currentIndex)].filter(isAvailable);
  return [
    ...rotated.filter((t) => t.category === current.category),
    ...rotated.filter((t) => t.category !== current.category),
  ].slice(0, limit);
}

export function RelatedTools({
  currentId,
  tools,
  limit = 4,
  title = "Related PDF tools",
  className,
}: RelatedToolsProps) {
  const enabledToolIds = useEnabledToolIds();
  const isAvailable = (tool: ToolDefinition) => enabledToolIds.has(tool.id);
  const list = tools ? tools.filter(isAvailable).slice(0, limit) : getRelatedTools(currentId, limit, isAvailable);
  if (list.length === 0) return null;
  return (
    <section aria-labelledby="related-tools-heading" className={cn("", className)}>
      <h2 id="related-tools-heading" className="mb-4 text-xl font-bold text-navy">
        {title}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((tool) => (
          <li key={tool.id}>
            <ToolCard tool={tool} compact />
          </li>
        ))}
      </ul>
    </section>
  );
}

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
  const current = ALL_TOOLS.find((t) => t.id === currentId);
  const others = ALL_TOOLS.filter((t) => t.id !== currentId && isAvailable(t));
  const score = (t: ToolDefinition) => (current && t.category === current.category ? 2 : 0) + (t.popular ? 1 : 0);
  return others
    .map((tool, index) => ({ tool, index }))
    .sort((a, b) => score(b.tool) - score(a.tool) || a.index - b.index)
    .slice(0, limit)
    .map((x) => x.tool);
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

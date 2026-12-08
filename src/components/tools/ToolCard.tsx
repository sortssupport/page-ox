import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { ToolIcon } from "./ToolIcon";

interface ToolCardProps {
  tool: ToolDefinition;
  /** Compact variant used in dense grids / related lists. */
  compact?: boolean;
  className?: string;
}

export function ToolCard({ tool, compact, className }: ToolCardProps) {
  return (
    <Link
      href={tool.href}
      className={cn(
        "group relative flex h-full flex-col rounded-2xl border border-border bg-white shadow-soft",
        "transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-blue/40 hover:shadow-lift",
        compact ? "gap-3 p-4" : "gap-4 p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-xl bg-blue-soft text-blue transition-colors duration-200",
            "group-hover:bg-blue group-hover:text-white",
            compact ? "size-10" : "size-12",
          )}
        >
          <ToolIcon name={tool.icon} className={compact ? "size-5" : "size-6"} />
        </span>
        {tool.popular && !compact && <Badge variant="blue">Popular</Badge>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-navy">{tool.name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{tool.shortDescription}</p>
      </div>
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:opacity-100">
        Open tool
        <ArrowRight className="size-4" aria-hidden="true" />
      </span>
    </Link>
  );
}

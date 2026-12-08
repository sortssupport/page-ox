"use client";

import { useMemo } from "react";
import { usePublicSiteConfig } from "@/components/providers/SiteConfigProvider";
import { ALL_TOOLS, getPopularTools, type ToolCategory, type ToolDefinition } from "@/lib/tools";

/** Tools that are enabled in the admin panel (defaults: all on), in the admin-defined order. */
export function useEnabledTools(): ToolDefinition[] {
  const { tools } = usePublicSiteConfig();
  return useMemo(
    () =>
      ALL_TOOLS.filter((tool) => tools[tool.id]?.enabled !== false).sort(
        (a, b) => (tools[a.id]?.order ?? 0) - (tools[b.id]?.order ?? 0),
      ),
    [tools],
  );
}

/** Popular tools that are enabled, honouring the admin's "popular" overrides. */
export function useEnabledPopularTools(): ToolDefinition[] {
  const { tools } = usePublicSiteConfig();
  return useMemo(() => {
    const builtIn = new Set(getPopularTools().map((t) => t.id));
    return ALL_TOOLS.filter((tool) => {
      const settings = tools[tool.id];
      if (settings?.enabled === false) return false;
      return settings?.popular ?? builtIn.has(tool.id);
    });
  }, [tools]);
}

export function useEnabledToolsByCategory(category: ToolCategory): ToolDefinition[] {
  const enabled = useEnabledTools();
  return useMemo(() => enabled.filter((t) => t.category === category), [enabled, category]);
}

/** Set of enabled tool ids, for filtering lists built from ALL_TOOLS. */
export function useEnabledToolIds(): ReadonlySet<string> {
  const enabled = useEnabledTools();
  return useMemo(() => new Set(enabled.map((t) => t.id)), [enabled]);
}

"use client";

import { useMemo } from "react";
import { ALL_TOOLS, getPopularTools, getToolsByCategory, type ToolCategory, type ToolDefinition } from "@/lib/tools";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";

/** Tools that are enabled in the admin panel (defaults: all on). */
export function useEnabledTools(): ToolDefinition[] {
  const config = useAdminConfig();
  return useMemo(
    () => ALL_TOOLS.filter((tool) => config.tools[tool.id]?.enabled !== false).sort(
      (a, b) => (config.tools[a.id]?.order ?? 0) - (config.tools[b.id]?.order ?? 0),
    ),
    [config.tools],
  );
}

export function useEnabledPopularTools(): ToolDefinition[] {
  const config = useAdminConfig();
  return useMemo(() => {
    return getPopularTools().filter((tool) => {
      const settings = config.tools[tool.id];
      if (settings?.enabled === false) return false;
      if (settings?.popular === false) return false;
      return true;
    });
  }, [config.tools]);
}

export function useEnabledToolsByCategory(category: ToolCategory): ToolDefinition[] {
  const enabled = useEnabledTools();
  return useMemo(() => enabled.filter((t) => t.category === category), [enabled, category]);
}

"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, Toggle, useSaveStatus } from "@/components/admin/controls";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { updateAdminConfig } from "@/lib/admin/store";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";
import { ALL_TOOLS, TOOL_CATEGORIES, type ToolId } from "@/lib/tools";

export default function AdminToolsPage() {
  const config = useAdminConfig();
  const { status, run } = useSaveStatus();

  const enabledCount = ALL_TOOLS.filter((t) => config.tools[t.id]?.enabled ?? true).length;

  function setTool(id: ToolId, patch: { enabled?: boolean; popular?: boolean }) {
    void run(() =>
      updateAdminConfig((draft) => {
        draft.tools[id] = { ...draft.tools[id], ...patch };
      }),
    );
  }

  function setAll(enabled: boolean) {
    void run(() =>
      updateAdminConfig((draft) => {
        for (const tool of ALL_TOOLS) draft.tools[tool.id] = { ...draft.tools[tool.id], enabled };
      }),
    );
  }

  return (
    <>
      <AdminPageHeader
        title="Tools"
        description="Enable or disable tools and choose which ones are marked as popular. Changes save instantly."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setAll(true)}>
              Enable all
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAll(false)}>
              Disable all
            </Button>
          </div>
        }
      />
      <LocalStorageNotice />

      <p className="mb-4 text-sm text-muted" aria-live="polite">
        {enabledCount} of {ALL_TOOLS.length} tools enabled.
        {status.kind === "error" && <span className="ml-2 font-semibold text-error">{status.message}</span>}
        {status.kind === "saved" && <span className="ml-2 font-semibold text-success">Saved.</span>}
      </p>

      <div className="space-y-6">
        {TOOL_CATEGORIES.map((category) => {
          const tools = ALL_TOOLS.filter((t) => t.category === category.id);
          return (
            <Panel key={category.id} title={category.name} description={category.description}>
              <ul className="divide-y divide-border">
                {tools.map((tool) => {
                  const settings = config.tools[tool.id];
                  const enabled = settings?.enabled ?? true;
                  const popular = settings?.popular ?? tool.popular;
                  return (
                    <li key={tool.id} className="flex flex-wrap items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-soft text-blue">
                        <ToolIcon name={tool.icon} className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                          {tool.name}
                          {!enabled && <Badge variant="error">Disabled</Badge>}
                        </p>
                        <p className="truncate text-sm text-muted">{tool.shortDescription}</p>
                        <Link
                          href={tool.href}
                          target="_blank"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-blue hover:underline"
                        >
                          {tool.href} <ExternalLink className="size-3" aria-hidden="true" />
                        </Link>
                      </div>
                      <div className="flex items-center gap-5 text-sm">
                        <label className="flex items-center gap-2 text-navy-soft">
                          <Toggle checked={popular} onChange={(v) => setTool(tool.id, { popular: v })} label={`${tool.name} popular`} />
                          Popular
                        </label>
                        <label className="flex items-center gap-2 font-semibold text-navy">
                          <Toggle checked={enabled} onChange={(v) => setTool(tool.id, { enabled: v })} label={`${tool.name} enabled`} />
                          Enabled
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
      </div>
    </>
  );
}

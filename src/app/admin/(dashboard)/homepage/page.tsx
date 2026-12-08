"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, SaveBar, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Input } from "@/components/ui/Input";
import { updateAdminConfig } from "@/lib/admin/store";
import type { HomepageSettings } from "@/lib/admin/types";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";
import { ALL_TOOLS, type ToolId } from "@/lib/tools";

const MAX_FEATURED = 8;

export default function AdminHomepagePage() {
  const config = useAdminConfig();
  const { status, run, clear } = useSaveStatus();
  const [draft, setDraft] = useState<HomepageSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const home = draft ?? config.homepage;
  const dirty = draft !== null;

  function edit(mutator: (d: HomepageSettings) => void) {
    const next = structuredClone(home);
    mutator(next);
    setDraft(next);
    setError(null);
    clear();
  }

  function toggleFeatured(id: ToolId, on: boolean) {
    if (on && home.featuredTools.length >= MAX_FEATURED) {
      setError(`You can feature up to ${MAX_FEATURED} tools.`);
      return;
    }
    edit((d) => {
      d.featuredTools = on ? [...d.featuredTools, id] : d.featuredTools.filter((t) => t !== id);
    });
  }

  async function save() {
    if (!draft) return;
    if (!draft.heroTitle.trim()) return setError("The hero title cannot be empty.");
    if (draft.announcement.enabled && !draft.announcement.text.trim()) {
      return setError("Enter announcement text or turn the announcement off.");
    }
    const href = draft.announcement.href.trim();
    if (href && !/^(\/|https?:\/\/)/.test(href)) {
      return setError("The announcement link must start with / or https://");
    }
    const saved = await run(() =>
      updateAdminConfig((c) => {
        c.homepage = { ...draft, announcement: { ...draft.announcement, href } };
      }),
    );
    if (saved) setDraft(null);
  }

  return (
    <>
      <AdminPageHeader title="Homepage" description="Hero copy, featured tools and the announcement bar." />
      <LocalStorageNotice />
      {error && (
        <Alert variant="error" className="mb-6" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      <div className="space-y-6">
        <Panel title="Hero section">
          <div className="space-y-5">
            <Input
              label="Hero title"
              value={home.heroTitle}
              onChange={(e) =>
                edit((d) => {
                  d.heroTitle = e.target.value;
                })
              }
            />
            <TextArea
              label="Hero subtitle"
              rows={3}
              value={home.heroSubtitle}
              onChange={(e) =>
                edit((d) => {
                  d.heroSubtitle = e.target.value;
                })
              }
            />
            <Input
              label="“View all tools” link label"
              value={home.ctaLabel}
              onChange={(e) =>
                edit((d) => {
                  d.ctaLabel = e.target.value;
                })
              }
            />
          </div>
        </Panel>

        <Panel title="Sections">
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block font-semibold text-navy">Show popular tools section</span>
              <span className="block text-sm text-muted">Shows the featured tools below the hero, or the tools marked as popular when none are featured.</span>
            </span>
            <Toggle
              checked={home.showPopularTools}
              onChange={(v) =>
                edit((d) => {
                  d.showPopularTools = v;
                })
              }
              label="Show popular tools"
            />
          </label>
        </Panel>

        <Panel
          title="Featured tools"
          description={`Shown in the popular tools section, in the order selected. Up to ${MAX_FEATURED}. Selected: ${home.featuredTools.length}.`}
        >
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_TOOLS.map((tool) => {
              const checked = home.featuredTools.includes(tool.id);
              return (
                <li key={tool.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold text-navy transition-colors has-checked:border-blue has-checked:bg-blue-soft">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleFeatured(tool.id, e.target.checked)}
                      className="size-4 accent-blue"
                    />
                    {tool.name}
                  </label>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Announcement bar" description="A short notice shown at the top of every public page, e.g. a new tool launch.">
          <div className="space-y-5">
            <label className="flex items-center justify-between gap-4">
              <span className="font-semibold text-navy">Show announcement</span>
              <Toggle
                checked={home.announcement.enabled}
                onChange={(v) =>
                  edit((d) => {
                    d.announcement.enabled = v;
                  })
                }
                label="Show announcement"
              />
            </label>
            <Input
              label="Announcement text"
              value={home.announcement.text}
              onChange={(e) =>
                edit((d) => {
                  d.announcement.text = e.target.value;
                })
              }
              maxLength={160}
            />
            <Input
              label="Link (optional)"
              value={home.announcement.href}
              onChange={(e) =>
                edit((d) => {
                  d.announcement.href = e.target.value;
                })
              }
              placeholder="/blog or https://..."
            />
          </div>
        </Panel>
      </div>

      <SaveBar dirty={dirty} onSave={save} onReset={() => setDraft(null)} status={status} />
    </>
  );
}

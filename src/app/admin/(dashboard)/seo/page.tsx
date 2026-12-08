"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, SaveBar, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { updateAdminConfig } from "@/lib/admin/store";
import type { PageSeo, SeoSettings } from "@/lib/admin/types";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";
import { ALL_TOOLS, type ToolId } from "@/lib/tools";

const parseKeywords = (value: string): string[] =>
  value
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

function isEmptyPageSeo(p: PageSeo): boolean {
  return !p.title?.trim() && !p.description?.trim() && !(p.keywords && p.keywords.length) && !p.noindex;
}

export default function AdminSeoPage() {
  const config = useAdminConfig();
  const { status, run, clear } = useSaveStatus();
  const [draft, setDraft] = useState<SeoSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Keyword text is kept as typed so commas/spaces are not eaten while editing.
  const [keywordText, setKeywordText] = useState<string | null>(null);
  const [toolKeywordText, setToolKeywordText] = useState<Record<string, string>>({});

  const seo = draft ?? config.seo;
  const dirty = draft !== null;

  function edit(mutator: (d: SeoSettings) => void) {
    const next = structuredClone(seo);
    mutator(next);
    setDraft(next);
    setError(null);
    clear();
  }

  function editTool(id: ToolId, patch: Partial<PageSeo>) {
    edit((d) => {
      const merged = { ...d.tools[id], ...patch };
      if (isEmptyPageSeo(merged)) delete d.tools[id];
      else d.tools[id] = merged;
    });
  }

  function discard() {
    setDraft(null);
    setKeywordText(null);
    setToolKeywordText({});
  }

  async function save() {
    if (!draft) return;
    if (!draft.titleTemplate.includes("%s")) {
      setError('The title template must contain "%s", which is replaced by the page title.');
      return;
    }
    if (!draft.defaultTitle.trim()) {
      setError("The default title cannot be empty.");
      return;
    }
    const next: SeoSettings = {
      ...draft,
      defaultKeywords: keywordText !== null ? parseKeywords(keywordText) : draft.defaultKeywords,
      twitterHandle: draft.twitterHandle.trim(),
    };
    const saved = await run(() =>
      updateAdminConfig((c) => {
        c.seo = next;
      }),
    );
    if (saved) {
      setDraft(null);
      setKeywordText(null);
      setToolKeywordText({});
    }
  }

  const descLen = seo.defaultDescription.length;

  return (
    <>
      <AdminPageHeader
        title="SEO"
        description="Default metadata and per-tool overrides. Keep titles under about 60 characters and descriptions under 160."
      />
      <LocalStorageNotice />
      <Alert variant="info" className="mb-6">
        These values are stored with your admin settings. Pages that are statically generated read their metadata at
        build time, so to change published metadata permanently also update the corresponding page or <code>site.ts</code>.
      </Alert>

      {error && (
        <Alert variant="error" className="mb-6" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Panel title="Site defaults" className="mb-6">
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Default title"
              value={seo.defaultTitle}
              onChange={(e) =>
                edit((d) => {
                  d.defaultTitle = e.target.value;
                })
              }
              hint={`${seo.defaultTitle.length} characters`}
            />
            <Input
              label="Title template"
              value={seo.titleTemplate}
              onChange={(e) =>
                edit((d) => {
                  d.titleTemplate = e.target.value;
                })
              }
              hint='Use "%s" where the page title goes.'
            />
          </div>

          <TextArea
            label="Default description"
            rows={3}
            value={seo.defaultDescription}
            onChange={(e) =>
              edit((d) => {
                d.defaultDescription = e.target.value;
              })
            }
            hint={`${descLen} characters${descLen > 160 ? " - search engines may truncate this" : ""}`}
          />

          <Input
            label="Default keywords"
            value={keywordText ?? seo.defaultKeywords.join(", ")}
            onChange={(e) => {
              setKeywordText(e.target.value);
              setDraft(structuredClone(seo));
              clear();
            }}
            hint="Comma separated."
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Open Graph image path or URL"
              value={seo.ogImage}
              onChange={(e) =>
                edit((d) => {
                  d.ogImage = e.target.value;
                })
              }
              hint="Recommended size 1200x630."
            />
            <Input
              label="Twitter / X handle"
              value={seo.twitterHandle}
              onChange={(e) =>
                edit((d) => {
                  d.twitterHandle = e.target.value;
                })
              }
              placeholder="@pagexo"
            />
          </div>

          <Input
            label="Google Search Console verification code"
            value={seo.googleVerification}
            onChange={(e) =>
              edit((d) => {
                d.googleVerification = e.target.value.trim();
              })
            }
            hint="Only the content value of the verification meta tag."
            spellCheck={false}
          />

          <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">
            <span>
              <span className="block font-semibold text-navy">Allow search engines to index the site</span>
              <span className="block text-sm text-muted">Turn off to ask crawlers not to index pages (noindex).</span>
            </span>
            <Toggle
              checked={seo.robotsIndex}
              onChange={(v) =>
                edit((d) => {
                  d.robotsIndex = v;
                })
              }
              label="Allow indexing"
            />
          </label>
        </div>
      </Panel>

      <Panel title="Per-tool overrides" description="Leave fields blank to use the tool's built-in metadata.">
        <ul className="space-y-3">
          {ALL_TOOLS.map((tool) => {
            const page: PageSeo = seo.tools[tool.id] ?? {};
            const hasOverride = !isEmptyPageSeo(page);
            return (
              <li key={tool.id}>
                <details className="group rounded-xl border border-border open:border-blue/40">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 marker:content-none [&::-webkit-details-marker]:hidden">
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                      {tool.name}
                      <code className="text-xs font-normal text-muted">{tool.href}</code>
                      {hasOverride && <Badge>Customised</Badge>}
                      {page.noindex && <Badge variant="warning">noindex</Badge>}
                    </span>
                    <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="space-y-4 border-t border-border p-4">
                    <Input
                      label="Meta title"
                      value={page.title ?? ""}
                      placeholder={tool.name}
                      onChange={(e) => editTool(tool.id, { title: e.target.value })}
                    />
                    <TextArea
                      label="Meta description"
                      rows={2}
                      value={page.description ?? ""}
                      placeholder={tool.shortDescription}
                      onChange={(e) => editTool(tool.id, { description: e.target.value })}
                      hint={`${(page.description ?? "").length} characters`}
                    />
                    <Input
                      label="Keywords (comma separated)"
                      value={toolKeywordText[tool.id] ?? (page.keywords ?? []).join(", ")}
                      placeholder={tool.keywords.join(", ")}
                      onChange={(e) => {
                        setToolKeywordText((t) => ({ ...t, [tool.id]: e.target.value }));
                        editTool(tool.id, { keywords: parseKeywords(e.target.value) });
                      }}
                    />
                    <label className="flex items-center gap-2 text-sm font-semibold text-navy">
                      <Toggle
                        checked={!!page.noindex}
                        onChange={(v) => editTool(tool.id, { noindex: v })}
                        label={`${tool.name} noindex`}
                      />
                      Hide this page from search engines (noindex)
                    </label>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </Panel>

      <SaveBar dirty={dirty} onSave={save} onReset={discard} status={status} />
    </>
  );
}

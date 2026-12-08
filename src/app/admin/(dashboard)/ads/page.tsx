"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, SaveBar, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { isAdPreviewEnabled, setAdPreviewEnabled, subscribeAdPreview } from "@/lib/ads/preview";
import {
  AD_CLIENT_ID_RE,
  AD_GROUP_LABELS,
  AD_GROUPS,
  AD_SLOTS,
  AD_UNIT_ID_RE,
  getAdSlotsByPage,
  type AdSlotConfig,
} from "@/lib/ads/slots";
import { updateAdminConfig } from "@/lib/admin/store";
import type { AdSlotAdminSettings, AdsSettings } from "@/lib/admin/types";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";

const ENV_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
const PAGES = getAdSlotsByPage();
const PAGE_HREF: Record<string, string> = { home: "/", "blog-article": "/blog", site: "/" };

function slotSettings(ads: AdsSettings, slot: AdSlotConfig): AdSlotAdminSettings {
  return ads.slots[slot.id] ?? { enabled: slot.enabled, adUnitId: "", code: "" };
}

function StatusItem({ done, children }: { done: boolean; children: React.ReactNode }) {
  const Icon = done ? CheckCircle2 : Circle;
  return (
    <li className="flex items-start gap-2.5 text-sm">
      <Icon className={done ? "mt-0.5 size-4.5 shrink-0 text-success" : "mt-0.5 size-4.5 shrink-0 text-muted"} />
      <span className={done ? "text-navy" : "text-navy-soft"}>{children}</span>
    </li>
  );
}

export default function AdminAdsPage() {
  const config = useAdminConfig();
  const { status, run, clear } = useSaveStatus();
  const [draft, setDraft] = useState<AdsSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useSyncExternalStore(subscribeAdPreview, isAdPreviewEnabled, () => false);

  const ads = draft ?? config.ads;
  const dirty = draft !== null;
  const clientId = ads.adsenseClientId.trim();
  const effectiveClientId = clientId || ENV_CLIENT_ID.trim();
  const defaultUnit = ads.defaultAdUnitId.trim();
  const clientIdInvalid = clientId.length > 0 && !AD_CLIENT_ID_RE.test(clientId);
  const defaultUnitInvalid = defaultUnit.length > 0 && !AD_UNIT_ID_RE.test(defaultUnit);

  const enabledSlots = AD_SLOTS.filter((s) => slotSettings(ads, s).enabled);
  const servable = enabledSlots.filter((s) => {
    const settings = slotSettings(ads, s);
    return settings.code.trim() || ((settings.adUnitId.trim() || defaultUnit) && effectiveClientId);
  });
  const live = ads.enabled ? servable.length : 0;

  function edit(mutator: (d: AdsSettings) => void) {
    const next = structuredClone(ads);
    mutator(next);
    setDraft(next);
    setError(null);
    clear();
  }

  function setSlot(slot: AdSlotConfig, patch: Partial<AdSlotAdminSettings>) {
    edit((d) => {
      d.slots[slot.id] = { ...slotSettings(d, slot), ...patch };
    });
  }

  function setMany(slots: readonly AdSlotConfig[], enabled: boolean) {
    edit((d) => {
      for (const slot of slots) d.slots[slot.id] = { ...slotSettings(d, slot), enabled };
    });
  }

  function toggleGlobal(on: boolean) {
    if (
      on &&
      !window.confirm(
        "Only switch ads on after Google AdSense has approved your site. Showing ads earlier can violate program policies.\n\nSwitch ads on?",
      )
    ) {
      return;
    }
    edit((d) => {
      d.enabled = on;
    });
  }

  async function save() {
    if (!draft) return;
    if (clientIdInvalid) return setError('The publisher ID must look like "ca-pub-1234567890123456".');
    if (defaultUnitInvalid) return setError("The default ad unit ID must be the number from AdSense (data-ad-slot).");
    const badSlot = AD_SLOTS.find((s) => {
      const unit = draft.slots[s.id]?.adUnitId.trim() ?? "";
      return unit.length > 0 && !AD_UNIT_ID_RE.test(unit);
    });
    if (badSlot) return setError(`The ad unit ID for "${badSlot.pageName} - ${badSlot.name}" must be a number.`);
    if (draft.enabled && !(clientId || ENV_CLIENT_ID)) {
      return setError("Enter your AdSense publisher ID before switching ads on.");
    }
    const saved = await run(() =>
      updateAdminConfig((c) => {
        c.ads = { ...draft, adsenseClientId: clientId, defaultAdUnitId: defaultUnit };
      }),
    );
    if (saved) setDraft(null);
  }

  return (
    <>
      <AdminPageHeader
        title="Ads"
        description={`${AD_SLOTS.length} ad placements across every page (3-4 per page). Connect AdSense once and they all fill automatically.`}
      />
      <LocalStorageNotice />

      {error && (
        <Alert variant="error" className="mb-6" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Panel title="Connect Google AdSense" className="mb-6">
        <ol className="space-y-3">
          <StatusItem done={!!effectiveClientId && !clientIdInvalid}>
            <strong>Publisher ID</strong> entered below. The AdSense script then loads on every page and{" "}
            <a href="/ads.txt" target="_blank" className="font-semibold text-blue underline">
              /ads.txt
            </a>{" "}
            is published, which Google needs to review your site.
          </StatusItem>
          <StatusItem done={!!defaultUnit && !defaultUnitInvalid}>
            <strong>Default ad unit</strong>: in AdSense go to Ads → By ad unit → Display ads, create a responsive unit,
            and copy the number from <code>data-ad-slot=&quot;…&quot;</code>. Every placement uses it unless it has its own.
          </StatusItem>
          <StatusItem done={ads.enabled}>
            <strong>Ads switched on</strong>, after Google has approved the site.
          </StatusItem>
        </ol>
        <p className="mt-4 rounded-xl bg-surface p-3 text-sm font-semibold text-navy" aria-live="polite">
          {live > 0
            ? `${live} of ${AD_SLOTS.length} placements will show ads${dirty ? " once you save" : ""}.`
            : `No ads are showing yet. ${servable.length} of ${AD_SLOTS.length} placements are ready.`}
        </p>
      </Panel>

      <Panel title="Settings" className="mb-6">
        <div className="space-y-5">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">
            <span>
              <span className="block font-semibold text-navy">Show ads on the site</span>
              <span className="block text-sm text-muted">
                Master switch. When off, no ad renders anywhere (the AdSense script still loads for site review).
              </span>
            </span>
            <Toggle checked={ads.enabled} onChange={toggleGlobal} label="Show ads on the site" />
          </label>

          <div className="grid gap-5 md:grid-cols-2">
            <Input
              label="AdSense publisher ID"
              placeholder={ENV_CLIENT_ID || "ca-pub-1234567890123456"}
              value={ads.adsenseClientId}
              onChange={(e) =>
                edit((d) => {
                  d.adsenseClientId = e.target.value;
                })
              }
              error={clientIdInvalid ? 'Format: "ca-pub-" followed by digits.' : undefined}
              hint={ENV_CLIENT_ID && !clientId ? `Using ${ENV_CLIENT_ID} from NEXT_PUBLIC_ADSENSE_CLIENT.` : "AdSense → Account → Account information."}
              spellCheck={false}
              autoComplete="off"
            />
            <Input
              label="Default ad unit ID"
              placeholder="1234567890"
              inputMode="numeric"
              value={ads.defaultAdUnitId}
              onChange={(e) =>
                edit((d) => {
                  d.defaultAdUnitId = e.target.value;
                })
              }
              error={defaultUnitInvalid ? "Digits only - the data-ad-slot number." : undefined}
              hint="A responsive display ad unit. Used by every placement."
              spellCheck={false}
              autoComplete="off"
            />
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
            <span>
              <span className="block font-semibold text-navy">Preview placements in this browser</span>
              <span className="block text-sm text-muted">
                Outlines every placement with its name on the public pages, only for you. Visitors see nothing. Saved
                instantly.
              </span>
            </span>
            <Toggle checked={preview} onChange={setAdPreviewEnabled} label="Preview ad placements" />
          </label>
          {preview && (
            <p className="text-sm text-muted">
              Preview is on - open the <Link href="/" className="font-semibold text-blue underline">homepage</Link> or any
              tool page to see the placements.
            </p>
          )}
        </div>
      </Panel>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge variant={ads.enabled ? "success" : "neutral"}>{ads.enabled ? "Ads on" : "Ads off"}</Badge>
          {enabledSlots.length} of {AD_SLOTS.length} placements enabled
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setMany(AD_SLOTS, true)}>
            Enable all
          </Button>
          <Button size="sm" variant="outline" onClick={() => setMany(AD_SLOTS, false)}>
            Disable all
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {AD_GROUPS.map((group) => {
          const pages = PAGES.filter((p) => p.group === group);
          return (
            <Panel key={group} title={AD_GROUP_LABELS[group]}>
              <ul className="space-y-3">
                {pages.map((page) => {
                  const onCount = page.slots.filter((s) => slotSettings(ads, s).enabled).length;
                  const allOn = onCount === page.slots.length;
                  return (
                    <li key={page.page}>
                      <details className="group rounded-xl border border-border">
                        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
                          <span>
                            <span className="font-semibold text-navy">{page.pageName}</span>
                            <span className="ml-2 text-xs text-muted">
                              {onCount}/{page.slots.length} on
                            </span>
                          </span>
                          <span className="flex items-center gap-3" onClick={(e) => e.preventDefault()}>
                            <Toggle
                              checked={allOn}
                              onChange={(v) => setMany(page.slots, v)}
                              label={`All ads on ${page.pageName}`}
                            />
                          </span>
                        </summary>
                        <ul className="space-y-4 border-t border-border p-4">
                          {page.slots.map((slot) => {
                            const settings = slotSettings(ads, slot);
                            const unit = settings.adUnitId.trim();
                            return (
                              <li key={slot.id} className="rounded-lg bg-surface p-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <p className="font-semibold text-navy">{slot.name}</p>
                                    <p className="text-xs text-muted">
                                      <code>{slot.id}</code> &middot; {slot.size.label}
                                      {slot.description ? <> &middot; {slot.description}</> : null}
                                    </p>
                                  </div>
                                  <Toggle
                                    checked={settings.enabled}
                                    onChange={(v) => setSlot(slot, { enabled: v })}
                                    label={`${slot.pageName} ${slot.name} enabled`}
                                  />
                                </div>
                                <div className="mt-3 grid gap-3 md:grid-cols-2">
                                  <Input
                                    label="Own ad unit ID (optional)"
                                    placeholder={defaultUnit ? `Default: ${defaultUnit}` : "Uses the default ad unit"}
                                    inputMode="numeric"
                                    value={settings.adUnitId}
                                    onChange={(e) => setSlot(slot, { adUnitId: e.target.value })}
                                    error={unit && !AD_UNIT_ID_RE.test(unit) ? "Digits only." : undefined}
                                    spellCheck={false}
                                    autoComplete="off"
                                  />
                                  <TextArea
                                    id={`code-${slot.id}`}
                                    label="Custom ad code (optional, replaces AdSense)"
                                    rows={2}
                                    spellCheck={false}
                                    className="font-mono text-xs"
                                    placeholder={'<ins class="adsbygoogle" ...></ins>'}
                                    value={settings.code}
                                    onChange={(e) => setSlot(slot, { code: e.target.value })}
                                  />
                                </div>
                              </li>
                            );
                          })}
                          {PAGE_HREF[page.page] !== undefined || page.group !== "site" ? (
                            <li className="text-xs text-muted">
                              Page:{" "}
                              <a
                                href={PAGE_HREF[page.page] ?? `/${page.page}`}
                                target="_blank"
                                className="font-semibold text-blue underline"
                              >
                                {PAGE_HREF[page.page] ?? `/${page.page}`}
                              </a>
                            </li>
                          ) : null}
                        </ul>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
      </div>

      <SaveBar dirty={dirty} onSave={save} onReset={() => setDraft(null)} status={status} />
    </>
  );
}

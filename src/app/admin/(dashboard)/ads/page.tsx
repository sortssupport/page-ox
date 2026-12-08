"use client";

import { useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, SaveBar, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { AD_PLACEMENTS, AD_SLOTS, getAdSlotsByPlacement } from "@/lib/ads/slots";
import { updateAdminConfig } from "@/lib/admin/store";
import type { AdsSettings } from "@/lib/admin/types";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";

const CLIENT_ID_RE = /^ca-pub-\d{10,}$/;

const PLACEMENT_LABELS: Record<string, string> = {
  header: "Header",
  homepage: "Homepage",
  tool: "Tool pages",
  sidebar: "Sidebar",
  footer: "Footer",
  mobile: "Mobile",
  desktop: "Desktop",
};

export default function AdminAdsPage() {
  const config = useAdminConfig();
  const { status, run, clear } = useSaveStatus();
  const [draft, setDraft] = useState<AdsSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ads = draft ?? config.ads;
  const dirty = draft !== null;
  const clientId = ads.adsenseClientId.trim();
  const clientIdInvalid = clientId.length > 0 && !CLIENT_ID_RE.test(clientId);

  function edit(mutator: (d: AdsSettings) => void) {
    const next = structuredClone(ads);
    mutator(next);
    setDraft(next);
    setError(null);
    clear();
  }

  function toggleGlobal(on: boolean) {
    if (
      on &&
      !window.confirm(
        "Only enable ads after Google AdSense has approved your site. Showing ads earlier can violate program policies.\n\nEnable ads?",
      )
    ) {
      return;
    }
    edit((d) => {
      d.enabled = on;
    });
  }

  function save() {
    if (!draft) return;
    if (clientIdInvalid) {
      setError('The AdSense client ID must look like "ca-pub-1234567890123456".');
      return;
    }
    if (draft.enabled && !clientId) {
      setError("Enter your AdSense client ID before enabling ads globally.");
      return;
    }
    const saved = run(() =>
      updateAdminConfig((c) => {
        c.ads = { ...draft, adsenseClientId: clientId };
      }),
    );
    if (saved) setDraft(null);
  }

  const enabledSlots = AD_SLOTS.filter((s) => ads.slots[s.id]?.enabled).length;

  return (
    <>
      <AdminPageHeader
        title="Ads"
        description={`Manage all ${AD_SLOTS.length} ad placements. Ads are disabled by default and only render when the global switch and the slot switch are both on and ad code is present.`}
      />
      <LocalStorageNotice />

      <Alert variant="warning" title="Do not enable ads before AdSense approval" className="mb-6">
        Wait until Google AdSense has reviewed and approved your site. Keep ads away from upload areas, never click your
        own ads, and make sure your Privacy Policy matches your advertising setup.
      </Alert>

      {error && (
        <Alert variant="error" className="mb-6" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Panel title="Global settings" className="mb-6">
        <div className="space-y-5">
          <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">
            <span>
              <span className="block font-semibold text-navy">Enable ads on the site</span>
              <span className="block text-sm text-muted">
                Master switch. When off, no ad renders anywhere regardless of slot settings.
              </span>
            </span>
            <Toggle checked={ads.enabled} onChange={toggleGlobal} label="Enable ads globally" />
          </label>

          <Input
            label="AdSense client ID"
            placeholder={process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "ca-pub-1234567890123456"}
            value={ads.adsenseClientId}
            onChange={(e) =>
              edit((d) => {
                d.adsenseClientId = e.target.value;
              })
            }
            error={clientIdInvalid ? 'Format: "ca-pub-" followed by digits.' : undefined}
            hint="Used to load the AdSense script on the public site."
            spellCheck={false}
            autoComplete="off"
          />
        </div>
      </Panel>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Badge variant={ads.enabled ? "warning" : "neutral"}>{ads.enabled ? "Ads on" : "Ads off"}</Badge>
        {enabledSlots} of {AD_SLOTS.length} slots enabled
      </div>

      <div className="space-y-6">
        {AD_PLACEMENTS.map((placement) => (
          <Panel key={placement} title={PLACEMENT_LABELS[placement] ?? placement}>
            <ul className="space-y-5">
              {getAdSlotsByPlacement(placement).map((slot) => {
                const settings = ads.slots[slot.id] ?? { enabled: false, code: "" };
                const missingCode = settings.enabled && settings.code.trim().length === 0;
                return (
                  <li key={slot.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{slot.name}</p>
                        <p className="text-xs text-muted">
                          <code>{slot.id}</code> &middot; {slot.size.label}
                        </p>
                        {slot.description && <p className="mt-1 text-sm text-muted">{slot.description}</p>}
                      </div>
                      <label className="flex items-center gap-2 text-sm font-semibold text-navy">
                        <Toggle
                          checked={settings.enabled}
                          onChange={(v) =>
                            edit((d) => {
                              d.slots[slot.id] = { ...settings, enabled: v };
                            })
                          }
                          label={`${slot.name} enabled`}
                        />
                        Enabled
                      </label>
                    </div>
                    <TextArea
                      id={`code-${slot.id}`}
                      label="Ad code"
                      rows={3}
                      spellCheck={false}
                      className="mt-3 font-mono text-xs"
                      placeholder={'<ins class="adsbygoogle" ... ></ins>'}
                      value={settings.code}
                      onChange={(e) =>
                        edit((d) => {
                          d.slots[slot.id] = { ...settings, code: e.target.value };
                        })
                      }
                    />
                    {missingCode && (
                      <p className="mt-1.5 text-xs font-semibold text-warning">
                        Enabled but no ad code pasted - this slot will render nothing.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>

      <SaveBar dirty={dirty} onSave={save} onReset={() => setDraft(null)} status={status} />
    </>
  );
}

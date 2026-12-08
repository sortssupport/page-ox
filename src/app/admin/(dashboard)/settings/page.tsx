"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, SaveBar, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import {
  clearLegacyBrowserConfig,
  exportAdminConfig,
  importAdminConfig,
  readLegacyBrowserConfig,
  resetAdminConfig,
  updateAdminConfig,
} from "@/lib/admin/store";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";
import { downloadBlob } from "@/lib/utils";

type Maintenance = { enabled: boolean; message: string };

const noopSubscribe = () => () => {};

export default function AdminSettingsPage() {
  const config = useAdminConfig();
  const maintenanceSave = useSaveStatus();
  const [draft, setDraft] = useState<Maintenance | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Settings that older versions kept in this browser only (read once, client-side).
  const legacyBrowserConfig = useSyncExternalStore(noopSubscribe, readLegacyBrowserConfig, () => null);
  const [legacyHandled, setLegacyHandled] = useState(false);

  const maintenance = draft ?? config.maintenance;

  function editMaintenance(patch: Partial<Maintenance>) {
    setDraft({ ...maintenance, ...patch });
    maintenanceSave.clear();
  }

  async function saveMaintenance() {
    if (!draft) return;
    const saved = await maintenanceSave.run(() =>
      updateAdminConfig((c) => {
        c.maintenance = draft;
      }),
    );
    if (saved) setDraft(null);
  }

  function onExport() {
    const blob = new Blob([exportAdminConfig(config)], { type: "application/json" });
    downloadBlob(blob, "pagexo-admin-config.json");
    setNotice({ kind: "success", text: "Settings exported." });
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("That file is too large to be a settings export.");
      await importAdminConfig(await file.text());
      setDraft(null);
      setNotice({ kind: "success", text: "Settings imported and saved for the whole site." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Import failed." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onReset() {
    if (!window.confirm("Reset ALL admin settings (tools, ads, SEO, homepage, blog) to defaults? This cannot be undone.")) return;
    try {
      await resetAdminConfig();
      setDraft(null);
      setNotice({ kind: "success", text: "All settings were reset to defaults." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Reset failed." });
    }
  }

  async function onImportLegacy() {
    if (!legacyBrowserConfig) return;
    if (!window.confirm("Replace the site-wide settings with the ones saved in this browser by the old version?")) return;
    try {
      await importAdminConfig(legacyBrowserConfig);
      clearLegacyBrowserConfig();
      setLegacyHandled(true);
      setDraft(null);
      setNotice({ kind: "success", text: "Browser settings imported and saved for the whole site." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Import failed." });
    }
  }

  function onDiscardLegacy() {
    clearLegacyBrowserConfig();
    setLegacyHandled(true);
  }

  return (
    <>
      <AdminPageHeader title="Settings" description="Maintenance mode, backups and resets." />
      <LocalStorageNotice />

      {notice && (
        <Alert variant={notice.kind} className="mb-6" onDismiss={() => setNotice(null)}>
          {notice.text}
        </Alert>
      )}

      {legacyBrowserConfig && !legacyHandled && (
        <Alert variant="warning" title="Settings found in this browser" className="mb-6">
          An older version saved admin settings in this browser only, so visitors never saw them. Import them to apply
          them to the whole site, or discard them.
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void onImportLegacy()}>
              Import browser settings
            </Button>
            <Button size="sm" variant="ghost" onClick={onDiscardLegacy}>
              Discard
            </Button>
          </div>
        </Alert>
      )}

      <div className="space-y-6">
        <Panel
          title="Maintenance mode"
          description="Shows this message in a banner at the top of every public page. Tools keep working."
        >
          <div className="space-y-5">
            <label className="flex items-center justify-between gap-4">
              <span className="font-semibold text-navy">Maintenance mode enabled</span>
              <Toggle
                checked={maintenance.enabled}
                onChange={(v) => editMaintenance({ enabled: v })}
                label="Maintenance mode"
              />
            </label>
            <TextArea
              label="Message"
              rows={3}
              value={maintenance.message}
              onChange={(e) => editMaintenance({ message: e.target.value })}
            />
          </div>
          <SaveBar
            dirty={draft !== null}
            onSave={saveMaintenance}
            onReset={() => setDraft(null)}
            status={maintenanceSave.status}
          />
        </Panel>

        <Panel title="Backup and restore" description="Download a backup of the site settings or restore one.">
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" leftIcon={<Download className="size-4" aria-hidden="true" />} onClick={onExport}>
              Export JSON
            </Button>
            <Button
              variant="outline"
              leftIcon={<Upload className="size-4" aria-hidden="true" />}
              onClick={() => fileRef.current?.click()}
            >
              Import JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Import settings JSON file"
              tabIndex={-1}
              onChange={(e) => void onImport(e.target.files?.[0])}
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            Exports include ad code and blog posts. Treat the file as private.
          </p>
        </Panel>

        <Panel title="Server configuration" description="Set these environment variables on your host.">
          <ul className="space-y-2 text-sm text-navy-soft">
            <li>
              <code className="rounded bg-surface-strong px-1.5 py-0.5 text-xs">ADMIN_PASSWORD</code> - required in
              production; login is disabled without it.
            </li>
            <li>
              <code className="rounded bg-surface-strong px-1.5 py-0.5 text-xs">ADMIN_SESSION_SECRET</code> - long random
              string used to sign session cookies. Required in production.
            </li>
            <li>
              <code className="rounded bg-surface-strong px-1.5 py-0.5 text-xs">ADMIN_CONFIG_PATH</code> - optional; where
              site settings are stored (default <code className="text-xs">data/admin-config.json</code>). Must be on a
              persistent, writable disk.
            </li>
            <li>
              <code className="rounded bg-surface-strong px-1.5 py-0.5 text-xs">NEXT_PUBLIC_SITE_URL</code> - canonical
              site URL used in the sitemap and metadata.
            </li>
            <li>
              <code className="rounded bg-surface-strong px-1.5 py-0.5 text-xs">NEXT_PUBLIC_ADSENSE_CLIENT</code> -
              optional AdSense publisher ID.
            </li>
          </ul>
        </Panel>

        <Panel title="Danger zone">
          <p className="mb-4 text-sm text-muted">Return every site-wide admin setting to its default.</p>
          <Button variant="danger" leftIcon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={() => void onReset()}>
            Reset all settings
          </Button>
        </Panel>
      </div>
    </>
  );
}

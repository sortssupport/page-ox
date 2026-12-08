"use client";

import { useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel, SaveBar, TextArea, Toggle, useSaveStatus } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { exportAdminConfig, importAdminConfig, resetAdminConfig, updateAdminConfig } from "@/lib/admin/store";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";
import { downloadBlob } from "@/lib/utils";

type Maintenance = { enabled: boolean; message: string };

export default function AdminSettingsPage() {
  const config = useAdminConfig();
  const maintenanceSave = useSaveStatus();
  const [draft, setDraft] = useState<Maintenance | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const maintenance = draft ?? config.maintenance;

  function editMaintenance(patch: Partial<Maintenance>) {
    setDraft({ ...maintenance, ...patch });
    maintenanceSave.clear();
  }

  function saveMaintenance() {
    if (!draft) return;
    const saved = maintenanceSave.run(() =>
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
      importAdminConfig(await file.text());
      setDraft(null);
      setNotice({ kind: "success", text: "Settings imported and saved to this browser." });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Import failed." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onReset() {
    if (!window.confirm("Reset ALL admin settings (tools, ads, SEO, homepage, blog) to defaults? This cannot be undone.")) return;
    resetAdminConfig();
    setDraft(null);
    setNotice({ kind: "success", text: "All settings were reset to defaults." });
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

      <div className="space-y-6">
        <Panel title="Maintenance mode" description="Stores a maintenance flag and message in the admin configuration.">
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

        <Panel title="Backup and restore" description="Move your settings between browsers or keep a backup.">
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
              string used to sign session cookies.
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
          <p className="mb-4 text-sm text-muted">Remove every saved admin setting from this browser and return to defaults.</p>
          <Button variant="danger" leftIcon={<RotateCcw className="size-4" aria-hidden="true" />} onClick={onReset}>
            Reset all settings
          </Button>
        </Panel>
      </div>
    </>
  );
}

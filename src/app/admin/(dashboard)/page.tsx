"use client";

import Link from "next/link";
import { ArrowRight, Megaphone, Newspaper, Search, Wrench, type LucideIcon } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { LocalStorageNotice, Panel } from "@/components/admin/controls";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { AD_SLOTS } from "@/lib/ads/slots";
import { BLOG_POSTS } from "@/lib/blog/posts";
import { resolveAdSlotContent } from "@/lib/admin/config";
import { useAdminConfig } from "@/lib/admin/useAdminConfig";
import { ALL_TOOLS } from "@/lib/tools";

function Stat({
  label,
  value,
  sub,
  href,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub: string;
  href: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-border bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-blue/40 hover:shadow-lift"
    >
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-xl bg-blue-soft text-blue">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
      <p className="mt-4 text-3xl font-extrabold text-navy">{value}</p>
      <p className="text-sm font-semibold text-navy-soft">{label}</p>
      <p className="mt-0.5 text-xs text-muted">{sub}</p>
    </Link>
  );
}

export default function AdminOverviewPage() {
  const config = useAdminConfig();

  const enabledTools = ALL_TOOLS.filter((t) => config.tools[t.id]?.enabled ?? true).length;
  const envClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
  const activeSlots = AD_SLOTS.filter((s) => resolveAdSlotContent(config.ads, s.id, envClientId).kind !== "none").length;
  const slotsEnabled = AD_SLOTS.filter((s) => config.ads.slots[s.id]?.enabled).length;
  const slotsWithCode = AD_SLOTS.filter((s) => (config.ads.slots[s.id]?.code ?? "").trim().length > 0).length;
  const publishedAdminPosts = config.blog.posts.filter((p) => p.published).length;
  const overrides = Object.keys(config.seo.tools).length;

  return (
    <>
      <AdminPageHeader title="Overview" description="A snapshot of your Page Xo site configuration." />
      <LocalStorageNotice />

      {config.maintenance.enabled && (
        <Alert variant="warning" title="Maintenance mode is on" className="mb-6">
          {config.maintenance.message}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={Wrench}
          label="Tools enabled"
          value={`${enabledTools}/${ALL_TOOLS.length}`}
          sub={enabledTools === ALL_TOOLS.length ? "All tools are available" : `${ALL_TOOLS.length - enabledTools} disabled`}
          href="/admin/tools"
        />
        <Stat
          icon={Megaphone}
          label="Ads showing"
          value={`${activeSlots}/${AD_SLOTS.length}`}
          sub={config.ads.enabled ? "Ads are globally on" : "Ads are globally off"}
          href="/admin/ads"
        />
        <Stat
          icon={Search}
          label="SEO overrides"
          value={String(overrides)}
          sub={config.seo.robotsIndex ? "Indexing allowed" : "Indexing blocked"}
          href="/admin/seo"
        />
        <Stat
          icon={Newspaper}
          label="Blog posts"
          value={String(BLOG_POSTS.length + publishedAdminPosts)}
          sub={`${BLOG_POSTS.length} built-in, ${config.blog.posts.length} in admin`}
          href="/admin/blog"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Advertising status">
          <dl className="space-y-3 text-sm">
            <Row label="Global ads switch" value={<Badge variant={config.ads.enabled ? "warning" : "neutral"}>{config.ads.enabled ? "On" : "Off"}</Badge>} />
            <Row
              label="AdSense client ID"
              value={config.ads.adsenseClientId ? <code className="text-xs">{config.ads.adsenseClientId}</code> : <span className="text-muted">Not set</span>}
            />
            <Row
              label="Default ad unit"
              value={config.ads.defaultAdUnitId ? <code className="text-xs">{config.ads.defaultAdUnitId}</code> : <span className="text-muted">Not set</span>}
            />
            <Row label="Slots enabled" value={`${slotsEnabled} of ${AD_SLOTS.length}`} />
            <Row label="Slots with custom code" value={`${slotsWithCode} of ${AD_SLOTS.length}`} />
          </dl>
          {!config.ads.enabled && (
            <p className="mt-4 text-xs text-muted">Ads stay off until you enable them. Wait for AdSense approval first.</p>
          )}
        </Panel>

        <Panel title="Homepage">
          <dl className="space-y-3 text-sm">
            <Row label="Hero title" value={<span className="text-right">{config.homepage.heroTitle}</span>} />
            <Row label="Featured tools" value={String(config.homepage.featuredTools.length)} />
            <Row
              label="Announcement bar"
              value={<Badge variant={config.homepage.announcement.enabled ? "blue" : "neutral"}>{config.homepage.announcement.enabled ? "Visible" : "Hidden"}</Badge>}
            />
          </dl>
          <Link href="/admin/homepage" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue hover:underline">
            Edit homepage <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Panel>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold text-navy">{value}</dd>
    </div>
  );
}

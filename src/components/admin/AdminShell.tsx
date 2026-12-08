"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  ExternalLink,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Newspaper,
  Search,
  Settings,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { loadAdminConfig } from "@/lib/admin/store";
import { useAdminConfigState } from "@/lib/admin/useAdminConfig";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/tools", label: "Tools", icon: Wrench },
  { href: "/admin/ads", label: "Ads", icon: Megaphone },
  { href: "/admin/seo", label: "SEO", icon: Search },
  { href: "/admin/homepage", label: "Homepage", icon: Home },
  { href: "/admin/blog", label: "Blog", icon: Newspaper },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuOpen = openPath === pathname;
  const configState = useAdminConfigState();

  useEffect(() => {
    void loadAdminConfig();
  }, []);

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
        <Image src={siteConfig.logo.mark} alt="" width={32} height={32} className="size-8 object-contain" />
        <span className="font-display text-lg font-extrabold uppercase">
          PAGE<span className="ml-1 text-blue">XO</span>
          <span className="ml-1.5 text-sm font-semibold normal-case text-white/70">Admin</span>
        </span>
      </div>
      <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                active ? "bg-blue text-white shadow-soft" : "text-white/70 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="size-4.5" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ExternalLink className="size-4.5" aria-hidden="true" />
          View site
        </a>
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          <LogOut className="size-4.5" aria-hidden="true" />
          {loggingOut ? "Signing out..." : "Log out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-full lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile top bar + drawer */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-white px-4 lg:hidden">
        <span className="inline-flex items-center gap-2 font-display font-extrabold uppercase text-navy">
          <Image src={siteConfig.logo.mark} alt="" width={24} height={24} className="size-6 object-contain" />
          PAGE<span className="text-blue">XO</span>
          <span className="text-sm font-semibold normal-case text-muted">Admin</span>
        </span>
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="admin-drawer"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setOpenPath(menuOpen ? null : pathname)}
          className="inline-flex size-10 items-center justify-center rounded-xl text-navy hover:bg-surface-strong"
        >
          {menuOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
        </button>
      </div>
      {menuOpen && (
        <div id="admin-drawer" className="fixed inset-0 top-14 z-20 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-navy/50"
            onClick={() => setOpenPath(null)}
          />
          <div className="relative h-full w-64 max-w-[80%]">{sidebar}</div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">
        {configState.status === "ready" ? (
          children
        ) : configState.status === "error" ? (
          <Alert variant="error" title="Could not load site settings">
            {configState.error}
            <div className="mt-3">
              <Button size="sm" onClick={() => void loadAdminConfig(true)}>
                Try again
              </Button>
            </div>
          </Alert>
        ) : (
          <p className="py-16 text-center text-sm text-muted" aria-busy="true">
            Loading site settings...
          </p>
        )}
      </main>
    </div>
  );
}

/** Consistent page title block for admin screens. */
export function AdminPageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

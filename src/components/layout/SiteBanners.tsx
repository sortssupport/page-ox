"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Megaphone, Wrench } from "lucide-react";
import type { AdminConfig } from "@/lib/admin/types";

interface SiteBannersProps {
  maintenance: AdminConfig["maintenance"];
  announcement: AdminConfig["homepage"]["announcement"];
}

/** Only allow site-relative links or http(s) URLs in the announcement bar. */
function safeHref(href: string): string | null {
  const value = href.trim();
  if (!value) return null;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Maintenance notice and announcement bar, configured in the admin panel. Hidden on admin routes. */
export function SiteBanners({ maintenance, announcement }: SiteBannersProps) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;

  const showMaintenance = maintenance.enabled && maintenance.message.trim().length > 0;
  const showAnnouncement = announcement.enabled && announcement.text.trim().length > 0;
  if (!showMaintenance && !showAnnouncement) return null;
  const href = showAnnouncement ? safeHref(announcement.href) : null;

  return (
    <>
      {showMaintenance && (
        <div role="status" className="bg-amber-100 text-amber-950">
          <p className="container-page flex items-center justify-center gap-2 py-2.5 text-center text-sm font-semibold">
            <Wrench className="size-4 shrink-0" aria-hidden="true" />
            {maintenance.message}
          </p>
        </div>
      )}
      {showAnnouncement && (
        <div className="bg-navy text-white">
          <p className="container-page flex items-center justify-center gap-2 py-2.5 text-center text-sm font-medium">
            <Megaphone className="size-4 shrink-0 text-blue" aria-hidden="true" />
            {href ? (
              <Link href={href} className="underline-offset-4 hover:underline">
                {announcement.text}
              </Link>
            ) : (
              announcement.text
            )}
          </p>
        </div>
      )}
    </>
  );
}

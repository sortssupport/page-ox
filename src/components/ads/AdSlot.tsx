"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { getAdSlot } from "@/lib/ads/slots";
import { getAdminConfig, getServerAdminConfig, isAdSlotActive, subscribeAdminConfig } from "@/lib/admin/store";
import { cn } from "@/lib/utils";

interface AdSlotProps {
  /** Id from `AD_SLOTS`, e.g. "home-hero-below". */
  id: string;
  className?: string;
  /**
   * Reserve vertical space even before the ad fills, so enabling a slot later never shifts layout.
   * Only applies while the slot is enabled - disabled slots render nothing.
   */
  reserveSpace?: boolean;
}

const ADSENSE_SCRIPT_ID = "pagexo-adsense-script";

function loadAdSense(clientId: string): void {
  if (!/^ca-pub-\d+$/.test(clientId) || document.getElementById(ADSENSE_SCRIPT_ID)) return;
  const script = document.createElement("script");
  script.id = ADSENSE_SCRIPT_ID;
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(script);
}

/**
 * Renders an advertisement for a configured slot.
 *
 * - Renders nothing unless ads are globally enabled AND the slot is enabled in the admin config.
 * - Never renders placeholder / fake ads.
 * - Ad code (pasted by the admin) is injected client-side only, after hydration.
 * - Keep these away from upload areas - place them beside or below tool content.
 */
export function AdSlot({ id, className, reserveSpace = true }: AdSlotProps) {
  const config = useSyncExternalStore(subscribeAdminConfig, getAdminConfig, getServerAdminConfig);
  const slot = getAdSlot(id);
  const active = !!slot && isAdSlotActive(config, id);
  const code = config.ads.slots[id]?.code?.trim() ?? "";
  const clientId = config.ads.adsenseClientId.trim();
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !code) return;
    const host = hostRef.current;
    if (!host) return;

    if (clientId) loadAdSense(clientId);

    // createContextualFragment executes <script> tags, unlike innerHTML.
    host.replaceChildren(document.createRange().createContextualFragment(code));
    if (host.querySelector("ins.adsbygoogle")) {
      try {
        const w = window as unknown as { adsbygoogle?: unknown[] };
        (w.adsbygoogle = w.adsbygoogle || []).push({});
      } catch {
        /* ad blockers / duplicate pushes are non-fatal */
      }
    }
    return () => host.replaceChildren();
  }, [active, code, clientId]);

  if (!active || !slot || !code) return null;

  const { width, height } = slot.size;
  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot={id}
      className={cn("mx-auto flex w-full flex-col items-center", className)}
      style={reserveSpace && height > 0 ? { minHeight: height, maxWidth: width > 0 ? width : undefined } : undefined}
    >
      <p className="mb-1 self-start text-[10px] font-medium tracking-wider text-muted/70 uppercase">Advertisement</p>
      <div ref={hostRef} className="w-full overflow-hidden" />
    </aside>
  );
}

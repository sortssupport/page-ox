"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePublicSiteConfig } from "@/components/providers/SiteConfigProvider";
import { getAdSlot } from "@/lib/ads/slots";
import { isAdPreviewEnabled, subscribeAdPreview } from "@/lib/ads/preview";
import { resolveAdSlotContent } from "@/lib/admin/config";
import { cn } from "@/lib/utils";

interface AdSlotProps {
  /** Id from `AD_SLOTS`, e.g. "merge-pdf-sidebar". */
  id: string;
  className?: string;
}

const ENV_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";

function pushAdSense(): void {
  try {
    const w = window as unknown as { adsbygoogle?: unknown[] };
    (w.adsbygoogle = w.adsbygoogle || []).push({});
  } catch {
    /* ad blockers / duplicate pushes are non-fatal */
  }
}

/** A responsive AdSense display unit. The AdSense script itself is loaded once by the root layout. */
function AdSenseUnit({ clientId, adUnitId }: { clientId: string; adUnitId: string }) {
  const pushed = useRef(false);
  useEffect(() => {
    if (pushed.current) return;
    pushed.current = true;
    pushAdSense();
  }, []);
  return (
    <ins
      className="adsbygoogle block w-full"
      style={{ display: "block" }}
      data-ad-client={clientId}
      data-ad-slot={adUnitId}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  );
}

/** Admin-pasted ad HTML. Injected after hydration; createContextualFragment runs its <script> tags. */
function CustomAdCode({ code }: { code: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.replaceChildren(document.createRange().createContextualFragment(code));
    if (host.querySelector("ins.adsbygoogle")) pushAdSense();
    return () => host.replaceChildren();
  }, [code]);
  return <div ref={hostRef} className="w-full overflow-hidden" />;
}

/**
 * One ad placement.
 *
 * - Renders nothing unless ads are switched on, the placement is enabled, and AdSense is connected
 *   (client ID + an ad unit) or the placement has custom code. Never shows fake ads to visitors.
 * - In preview mode (Admin → Ads, stored only in the admin's own browser) every placement is outlined
 *   with its id so the layout can be checked before AdSense fills it.
 */
export function AdSlot({ id, className }: AdSlotProps) {
  const { ads } = usePublicSiteConfig();
  const preview = useSyncExternalStore(subscribeAdPreview, isAdPreviewEnabled, () => false);
  const slot = getAdSlot(id);
  if (!slot) return null;

  const content = resolveAdSlotContent(ads, id, ENV_CLIENT_ID);
  const { width, height } = slot.size;
  const reserve = height > 0 ? { minHeight: height, maxWidth: width > 0 ? width : undefined } : { minHeight: 100 };

  if (content.kind === "none") {
    if (!preview) return null;
    const why =
      content.reason === "ads-off"
        ? "ads are switched off"
        : content.reason === "slot-off"
          ? "this placement is off"
          : "AdSense not connected";
    return (
      <div
        data-ad-preview={id}
        className={cn(
          "mx-auto flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-3 text-center text-xs text-amber-900",
          className,
        )}
        style={reserve}
      >
        <span className="font-bold">Ad: {slot.pageName} - {slot.name}</span>
        <code className="mt-0.5">{id}</code>
        <span className="mt-0.5 opacity-75">Preview only ({why})</span>
      </div>
    );
  }

  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot-id={id}
      className={cn(
        "mx-auto flex w-full flex-col items-center",
        preview && "rounded-xl outline-2 outline-offset-4 outline-amber-400 outline-dashed",
        className,
      )}
      style={{ minHeight: reserve.minHeight, maxWidth: reserve.maxWidth }}
    >
      <p className="mb-1 self-start text-[10px] font-medium tracking-wider text-muted/70 uppercase">Advertisement</p>
      {content.kind === "adsense" ? (
        <AdSenseUnit key={`${content.clientId}:${content.adUnitId}`} clientId={content.clientId} adUnitId={content.adUnitId} />
      ) : (
        <CustomAdCode code={content.code} />
      )}
    </aside>
  );
}

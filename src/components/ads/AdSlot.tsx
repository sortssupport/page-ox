"use client";

import { useEffect, useRef } from "react";
import { getAdSenseClientId, getAdSlot, getEnvAdUnit, type EnvAdUnit } from "@/lib/ads/slots";
import { cn } from "@/lib/utils";

interface AdSlotProps {
  /** Id from `AD_SLOTS`, e.g. "merge-pdf-sidebar". */
  id: string;
  className?: string;
}

function pushAdSense(): void {
  try {
    const w = window as unknown as { adsbygoogle?: unknown[] };
    (w.adsbygoogle = w.adsbygoogle || []).push({});
  } catch {
    /* ad blockers / duplicate pushes are non-fatal */
  }
}

/**
 * One AdSense unit: a responsive display unit ("auto"), a Multiplex unit ("autorelaxed") or an
 * In-feed unit ("fluid" + layout key).
 * The AdSense script itself is loaded once by the root layout.
 */
function AdSenseUnit({ clientId, unit }: { clientId: string; unit: EnvAdUnit }) {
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
      data-ad-slot={unit.adUnitId}
      {...(unit.format === "fluid"
        ? { "data-ad-format": "fluid", "data-ad-layout-key": unit.layoutKey }
        : unit.format === "autorelaxed"
          ? { "data-ad-format": "autorelaxed" }
          : { "data-ad-format": "auto", "data-full-width-responsive": "true" })}
    />
  );
}

/**
 * One ad placement.
 *
 * Renders nothing unless the build includes a valid publisher ID and a configured unit for the
 * placement. Ads are configured only through public build-time environment variables.
 */
export function AdSlot({ id, className }: AdSlotProps) {
  const slot = getAdSlot(id);
  if (!slot) return null;
  const clientId = getAdSenseClientId();
  const unit = getEnvAdUnit(slot);
  if (!clientId || !unit) return null;
  const { width, height } = slot.size;
  // In-feed and Multiplex units size themselves; only display units reserve a fixed-size box.
  const rectangular = unit.format === "auto" && height >= 250;
  const reserve =
    unit.format !== "auto"
      ? { minHeight: undefined, maxWidth: undefined }
      : height > 0
        ? { minHeight: height, maxWidth: width > 0 ? width : undefined }
        : { minHeight: 100 };

  return (
    <aside
      aria-label="Advertisement"
      data-ad-slot-id={id}
      className={cn("mx-auto flex w-full flex-col items-center", rectangular && "min-h-[250px]", className)}
      style={{ minHeight: reserve.minHeight, maxWidth: reserve.maxWidth }}
    >
      <p className="mb-1 self-start text-[10px] font-medium tracking-wider text-muted/70 uppercase">Advertisement</p>
      <AdSenseUnit key={`${clientId}:${unit.adUnitId}`} clientId={clientId} unit={unit} />
    </aside>
  );
}

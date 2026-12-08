import Script from "next/script";
import { AD_CLIENT_ID_RE } from "@/lib/ads/slots";

/**
 * Loads the AdSense script once per page whenever a publisher ID is configured, even while ads are
 * switched off: Google needs to find it on the site to review and approve it. Ad units only render
 * when ads are switched on in the admin panel (see AdSlot). Auto ads, if wanted, are switched on in
 * the AdSense dashboard and also use this script.
 */
export function AdSenseScript({ clientId }: { clientId: string }) {
  const id = clientId.trim();
  if (!AD_CLIENT_ID_RE.test(id)) return null;
  return (
    <Script
      id="pagexo-adsense-script"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(id)}`}
    />
  );
}

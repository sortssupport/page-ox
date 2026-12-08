import Script from "next/script";
import { getAdSenseClientId } from "@/lib/ads/slots";

/**
 * The publisher ID is embedded at build time. Without a valid ID no AdSense script is requested.
 */
export function AdSenseScript() {
  const id = getAdSenseClientId();
  if (!id) return null;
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

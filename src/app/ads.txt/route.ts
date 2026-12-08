import { buildAdsTxt } from "@/lib/ads/slots";
import { getSiteConfig } from "@/lib/server/siteConfig";

/**
 * /ads.txt - authorizes Google AdSense to sell ads on this site. Built from the publisher ID in
 * Admin → Ads (or NEXT_PUBLIC_ADSENSE_CLIENT). 404 until a valid publisher ID is set.
 */
export async function GET() {
  const config = await getSiteConfig();
  const body = buildAdsTxt(config.ads.adsenseClientId || process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "");
  if (!body) return new Response("Not found\n", { status: 404 });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

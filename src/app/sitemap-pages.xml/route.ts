import { getPageEntries, urlsetResponse } from "@/lib/seo/sitemaps";

export const dynamic = "force-static";

export function GET() {
  return urlsetResponse(getPageEntries());
}

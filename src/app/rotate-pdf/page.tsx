import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("rotate-pdf")!;

const title = "Rotate PDF Online - Free PDF Page Rotator";
const description =
  "Rotate PDF pages by 90, 180 or 270 degrees. Choose individual pages or the whole file, preview changes, and download a permanently rotated PDF.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "rotate pdf online",
    "rotate pdf pages",
    "turn pdf",
    "flip pdf pages",
    "rotate pdf free",
    "pdf rotator",
    ...tool.keywords,
  ],
  openGraph: {
    title: `${title} | ${siteConfig.name}`,
    description,
    url: absoluteUrl(tool.href),
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} | ${siteConfig.name}`,
    description,
  },
});

export async function generateMetadata(): Promise<Metadata> {
  return toolPageMetadata(tool, baseMetadata);
}

export default async function Page() {
  await assertToolEnabled(tool);
  return <ToolClient />;
}

import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("png-to-pdf")!;
const title = "PNG to PDF Online - Combine PNG Images into PDF";
const description =
  "Convert PNG images to PDF online. Reorder images, choose A4, A3, Letter or a custom size, set orientation and margins, preview, and download privately.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["png to pdf", "combine png to pdf", "convert png images to pdf", "image to pdf", ...tool.keywords],
  openGraph: {
    title: `${title} | ${siteConfig.name}`,
    description,
    url: absoluteUrl(tool.href),
    type: "website",
    siteName: siteConfig.name,
  },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
});

export async function generateMetadata(): Promise<Metadata> {
  return toolPageMetadata(tool, baseMetadata);
}

export default async function Page() {
  await assertToolEnabled(tool);
  return <ToolClient />;
}

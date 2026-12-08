import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("extract-images-from-pdf")!;
const title = "Extract Images from PDF Online - Save PDF Pictures";
const description =
  "Extract embedded images from PDF files online. Preview dimensions and sizes, download individual JPG or PNG files, or save everything as a ZIP — privately in your browser.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["extract images from pdf", "save pdf images", "pdf image extractor", "download pictures from pdf", ...tool.keywords],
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

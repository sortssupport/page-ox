import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("jpg-to-pdf")!;

const title = "JPG to PDF Online - Convert Images to PDF";
const description =
  "Convert JPG, PNG and other images to PDF online. Reorder pages, choose A4, A3, Letter or custom size, set margins and Fit or Fill — free and private in your browser.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "jpg to pdf",
    "jpeg to pdf",
    "image to pdf",
    "jpg to pdf online",
    "png to pdf",
    "photos to pdf",
    "convert images to pdf",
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

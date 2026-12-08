import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("header-footer-pdf")!;
const title = "Add Header, Footer and Page Numbers to PDF";
const description =
  "Add custom PDF headers, footers, page numbers and dates. Choose font size, color, alignment and selected pages — free and private in your browser.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["add page numbers to pdf", "pdf header footer", "add date to pdf", ...tool.keywords],
  openGraph: { title: `${title} | ${siteConfig.name}`, description, url: absoluteUrl(tool.href), type: "website", siteName: siteConfig.name },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
});

export async function generateMetadata(): Promise<Metadata> {
  return toolPageMetadata(tool, baseMetadata);
}

export default async function Page() {
  await assertToolEnabled(tool);
  return <ToolClient />;
}

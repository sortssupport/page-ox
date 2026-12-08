import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("resize-pdf")!;
const title = "Resize PDF Online - Change PDF Page Size";
const description =
  "Resize PDF pages to A4, A3, A5, Letter, Legal or custom dimensions. Choose orientation and margins while preserving proportions — private in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["resize pdf online", "change pdf page size", "pdf to a4", "scale pdf pages", ...tool.keywords],
  openGraph: { title: `${title} | ${siteConfig.name}`, description, url: absoluteUrl(tool.href), type: "website", siteName: siteConfig.name },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
});

export default function Page() {
  return <ToolClient />;
}

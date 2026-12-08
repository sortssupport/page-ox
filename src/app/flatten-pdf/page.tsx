import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("flatten-pdf")!;
const title = "Flatten PDF Forms and Annotations Online";
const description =
  "Flatten supported PDF form fields and annotation appearances into page content. Preview and download a less-editable copy, privately in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["flatten pdf online", "flatten pdf form", "make pdf fields non editable", ...tool.keywords],
  openGraph: { title: `${title} | ${siteConfig.name}`, description, url: absoluteUrl(tool.href), type: "website", siteName: siteConfig.name },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
});

export default function Page() {
  return <ToolClient />;
}

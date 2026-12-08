import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("edit-pdf-metadata")!;
const title = "Edit PDF Metadata Online - Title, Author and Keywords";
const description =
  "View and edit PDF title, author, subject, keywords, creator and producer. Verify the saved metadata locally and download a new PDF.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["edit pdf metadata online", "change pdf title", "pdf author keywords", ...tool.keywords],
  openGraph: { title: `${title} | ${siteConfig.name}`, description, url: absoluteUrl(tool.href), type: "website", siteName: siteConfig.name },
  twitter: { card: "summary_large_image", title: `${title} | ${siteConfig.name}`, description },
});

export default function Page() {
  return <ToolClient />;
}

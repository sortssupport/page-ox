import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("edit-pdf-metadata")!;
const title = "Edit PDF Metadata - Title, Author and Keywords";
const description =
  "View and edit PDF title, author, subject, keywords, creator and producer fields in your browser. Verify the changes, then download a new private PDF copy.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["edit pdf metadata online", "change pdf title", "pdf author keywords", ...tool.keywords],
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

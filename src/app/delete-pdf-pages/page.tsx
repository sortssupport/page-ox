import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("delete-pdf-pages")!;

const title = "Delete PDF Pages Online - Remove Pages from PDF";
const description =
  "Delete unwanted PDF pages online. Select pages by thumbnail or range, see remaining page count, and download a cleaned PDF — free and private in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "delete pdf pages",
    "delete pdf pages online",
    "remove pdf pages",
    "remove pages from pdf",
    "cut pdf pages",
    "delete pages from pdf free",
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

export default function Page() {
  return <ToolClient />;
}

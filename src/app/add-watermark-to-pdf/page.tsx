import type { Metadata } from "next";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("add-watermark-to-pdf")!;

const title = "Add Watermark to PDF Online - Text or Image Stamp";
const description =
  "Add a text or image watermark to PDF pages. Control font, color, opacity, rotation and position (including diagonal), preview with pdf-lib, then download — free in your browser.";

export const metadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: [
    "add watermark to pdf",
    "pdf watermark",
    "watermark pdf online",
    "diagonal watermark pdf",
    "stamp pdf",
    "logo watermark pdf",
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

import type { Metadata } from "next";
import { assertToolEnabled, toolPageMetadata } from "@/lib/server/toolPage";
import { toolMetadata } from "@/lib/toolMeta";
import { getToolBySlug } from "@/lib/tools";
import { absoluteUrl, siteConfig } from "@/lib/site";
import ToolClient from "./ToolClient";

const tool = getToolBySlug("pdf-to-csv")!;
const title = "PDF to CSV Online - Extract Tables from PDF";
const description =
  "Extract PDF tables into properly escaped CSV files. Preview detected rows and columns, tune column detection, use optional OCR, and download CSV or ZIP.";

const baseMetadata: Metadata = toolMetadata(tool, {
  title,
  description,
  keywords: ["pdf to csv", "extract tables from pdf", "pdf table to csv", "scanned pdf ocr csv", ...tool.keywords],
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

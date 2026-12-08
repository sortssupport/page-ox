import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isToolEnabled } from "@/lib/admin/config";
import { siteConfig } from "@/lib/site";
import type { ToolDefinition } from "@/lib/tools";
import { getSiteConfig } from "./siteConfig";

/** Apply the admin panel's per-tool SEO overrides to a tool page's built-in metadata. */
export async function toolPageMetadata(tool: ToolDefinition, base: Metadata): Promise<Metadata> {
  const config = await getSiteConfig();
  if (!isToolEnabled(config, tool.id)) return { ...base, robots: { index: false, follow: false } };

  const override = config.seo.tools[tool.id];
  if (!override) return base;

  const title = override.title?.trim() || undefined;
  const description = override.description?.trim() || undefined;
  const keywords = override.keywords?.filter((k) => k.trim().length > 0);
  const socialTitle = title ? `${title} | ${siteConfig.name}` : undefined;

  return {
    ...base,
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    ...(override.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      ...base.openGraph,
      ...(socialTitle ? { title: socialTitle } : {}),
      ...(description ? { description } : {}),
    },
    twitter: {
      ...base.twitter,
      ...(socialTitle ? { title: socialTitle } : {}),
      ...(description ? { description } : {}),
    },
  };
}

/** Respond with 404 when the admin has disabled this tool. */
export async function assertToolEnabled(tool: ToolDefinition): Promise<void> {
  const config = await getSiteConfig();
  if (!isToolEnabled(config, tool.id)) notFound();
}

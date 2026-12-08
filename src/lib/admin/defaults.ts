import { AD_SLOTS } from "@/lib/ads/slots";
import { siteConfig } from "@/lib/site";
import { ALL_TOOLS, type ToolId } from "@/lib/tools";
import type { AdminConfig, ToolAdminSettings } from "./types";

export const ADMIN_CONFIG_VERSION = 1 as const;

function buildToolDefaults(): Record<ToolId, ToolAdminSettings> {
  const result = {} as Record<ToolId, ToolAdminSettings>;
  ALL_TOOLS.forEach((tool, index) => {
    result[tool.id] = { enabled: true, popular: tool.popular, order: index };
  });
  return result;
}

/**
 * Fresh default configuration. A new object is returned every call so callers may mutate it.
 * The homepage copy matches the built-in site so an untouched config changes nothing.
 */
export function createDefaultAdminConfig(): AdminConfig {
  return {
    version: ADMIN_CONFIG_VERSION,
    tools: buildToolDefaults(),
    ads: {
      enabled: false,
      adsenseClientId: "",
      defaultAdUnitId: "",
      slots: Object.fromEntries(AD_SLOTS.map((slot) => [slot.id, { enabled: slot.enabled, adUnitId: "", code: "" }])),
    },
    seo: {
      titleTemplate: `%s | ${siteConfig.name}`,
      defaultTitle: "Free Online PDF Tools - Merge, Convert and Edit | Page Xo",
      defaultDescription: siteConfig.description,
      defaultKeywords: [...siteConfig.keywords],
      ogImage: siteConfig.logo.markDark,
      twitterHandle: siteConfig.twitterHandle,
      tools: {},
      googleVerification: "",
      robotsIndex: true,
    },
    homepage: {
      heroTitle: "All Your PDF Tools in One Place",
      heroSubtitle: "Merge, split, compress, convert and edit PDF files online. Fast, simple and secure.",
      ctaLabel: "View all tools",
      showPopularTools: true,
      featuredTools: [],
      announcement: { enabled: false, text: "", href: "" },
    },
    blog: { posts: [] },
    maintenance: { enabled: false, message: "We're doing some quick maintenance. Please check back soon." },
  };
}

export const DEFAULT_ADMIN_CONFIG: AdminConfig = createDefaultAdminConfig();

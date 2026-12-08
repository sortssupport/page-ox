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

/** Fresh default configuration. A new object is returned every call so callers may mutate it. */
export function createDefaultAdminConfig(): AdminConfig {
  const now = new Date().toISOString();
  return {
    version: ADMIN_CONFIG_VERSION,
    tools: buildToolDefaults(),
    ads: {
      enabled: false,
      adsenseClientId: "",
      slots: Object.fromEntries(AD_SLOTS.map((slot) => [slot.id, { enabled: slot.enabled, code: "" }])),
    },
    seo: {
      titleTemplate: `%s | ${siteConfig.name}`,
      defaultTitle: `${siteConfig.name} - Free Online PDF Tools`,
      defaultDescription: siteConfig.description,
      defaultKeywords: [...siteConfig.keywords],
      ogImage: "/og-image.png",
      twitterHandle: siteConfig.twitterHandle,
      tools: {},
      googleVerification: "",
      robotsIndex: true,
    },
    homepage: {
      heroTitle: "Every PDF tool you need, right in your browser",
      heroSubtitle:
        "Merge, split, compress, convert and edit PDFs for free. Your files are processed on your device and never uploaded.",
      ctaLabel: "Explore all tools",
      showPopularTools: true,
      featuredTools: ["compress-pdf", "merge-pdf", "pdf-to-jpg", "word-to-pdf"],
      announcement: { enabled: false, text: "", href: "" },
    },
    blog: {
      posts: [
        {
          id: "welcome-to-pagexo",
          slug: "welcome-to-pagexo",
          title: "Welcome to Page Xo",
          excerpt: "Private, fast PDF tools that run entirely in your browser.",
          content:
            "Page Xo gives you a full set of PDF tools - merge, split, compress, convert and more - without uploading your files anywhere. Everything happens locally in your browser.",
          author: "Page Xo Team",
          tags: ["announcement"],
          published: true,
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    maintenance: { enabled: false, message: "We're doing some quick maintenance. Please check back soon." },
  };
}

export const DEFAULT_ADMIN_CONFIG: AdminConfig = createDefaultAdminConfig();

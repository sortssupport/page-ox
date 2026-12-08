export type AdPlacement = "header" | "footer" | "sidebar" | "homepage" | "tool" | "mobile" | "desktop";

export interface AdSize {
  width: number;
  /** 0 = flexible / responsive height. */
  height: number;
  label: string;
}

export interface AdSlotConfig {
  id: string;
  name: string;
  placement: AdPlacement;
  size: AdSize;
  /** Disabled by default - turn on from the admin panel once ad code is configured. */
  enabled: boolean;
  description?: string;
}

const S = {
  leaderboard: { width: 728, height: 90, label: "Leaderboard 728x90" },
  banner: { width: 468, height: 60, label: "Banner 468x60" },
  billboard: { width: 970, height: 250, label: "Billboard 970x250" },
  mediumRectangle: { width: 300, height: 250, label: "Medium Rectangle 300x250" },
  largeRectangle: { width: 336, height: 280, label: "Large Rectangle 336x280" },
  halfPage: { width: 300, height: 600, label: "Half Page 300x600" },
  skyscraper: { width: 160, height: 600, label: "Wide Skyscraper 160x600" },
  mobileBanner: { width: 320, height: 50, label: "Mobile Banner 320x50" },
  mobileLarge: { width: 320, height: 100, label: "Large Mobile Banner 320x100" },
  responsive: { width: 0, height: 0, label: "Responsive" },
} as const satisfies Record<string, AdSize>;

function slot(
  id: string,
  name: string,
  placement: AdPlacement,
  size: AdSize,
  description?: string,
): AdSlotConfig {
  return { id, name, placement, size, enabled: false, description };
}

export const AD_SLOTS: readonly AdSlotConfig[] = [
  // Header
  slot("header-leaderboard", "Header Leaderboard", "header", S.leaderboard, "Below the main navigation (desktop)."),
  slot("header-billboard", "Header Billboard", "header", S.billboard, "Large banner at the top of the homepage."),
  slot("header-mobile-banner", "Header Mobile Banner", "header", S.mobileBanner, "Under the mobile header."),
  slot("header-sticky", "Header Sticky Banner", "header", S.banner, "Sticks to the top while scrolling."),

  // Homepage
  slot("home-hero-below", "Homepage Below Hero", "homepage", S.responsive, "Between the hero and the tool grid."),
  slot("home-between-tools", "Homepage Between Tool Groups", "homepage", S.leaderboard, "Between tool category sections."),
  slot("home-popular-tools", "Homepage Popular Tools", "homepage", S.mediumRectangle, "Beside the popular tools list."),
  slot("home-footer-above", "Homepage Above Footer", "homepage", S.billboard, "Last ad before the footer."),
  slot("home-blog-inline", "Homepage Blog Inline", "homepage", S.responsive, "Inside the latest blog posts section."),

  // Tool pages
  slot("tool-top", "Tool Page Top", "tool", S.leaderboard, "Above the tool upload area."),
  slot("tool-below-upload", "Tool Below Upload", "tool", S.responsive, "Under the file drop zone."),
  slot("tool-results", "Tool Results Panel", "tool", S.mediumRectangle, "Next to the download button after processing."),
  slot("tool-bottom", "Tool Page Bottom", "tool", S.leaderboard, "Below the tool and how-to content."),
  slot("tool-in-article", "Tool In-Article", "tool", S.responsive, "Inside the SEO article for the tool."),
  slot("tool-related", "Tool Related Tools", "tool", S.largeRectangle, "Next to the related tools grid."),

  // Sidebar
  slot("sidebar-top", "Sidebar Top", "sidebar", S.mediumRectangle, "First ad in the sidebar."),
  slot("sidebar-middle", "Sidebar Middle", "sidebar", S.halfPage, "Tall ad in the middle of the sidebar."),
  slot("sidebar-bottom", "Sidebar Bottom", "sidebar", S.mediumRectangle, "Last ad in the sidebar."),
  slot("sidebar-skyscraper", "Sidebar Skyscraper", "sidebar", S.skyscraper, "Narrow tall ad for wide layouts."),
  slot("sidebar-sticky", "Sidebar Sticky", "sidebar", S.mediumRectangle, "Sticks while the page scrolls."),

  // Footer
  slot("footer-top", "Footer Top", "footer", S.leaderboard, "Just above the footer links."),
  slot("footer-bottom", "Footer Bottom", "footer", S.banner, "Below the copyright line."),
  slot("footer-mobile", "Footer Mobile Banner", "footer", S.mobileLarge, "Large mobile banner above the footer."),

  // Mobile
  slot("mobile-sticky-bottom", "Mobile Sticky Bottom", "mobile", S.mobileBanner, "Anchored to the bottom of the screen."),
  slot("mobile-inline-1", "Mobile Inline 1", "mobile", S.mediumRectangle, "First in-content mobile unit."),
  slot("mobile-inline-2", "Mobile Inline 2", "mobile", S.mediumRectangle, "Second in-content mobile unit."),
  slot("mobile-results", "Mobile Results", "mobile", S.mobileLarge, "Shown after a conversion finishes."),

  // Desktop
  slot("desktop-left-rail", "Desktop Left Rail", "desktop", S.skyscraper, "Left of the content on very wide screens."),
  slot("desktop-right-rail", "Desktop Right Rail", "desktop", S.skyscraper, "Right of the content on very wide screens."),
  slot("desktop-inline", "Desktop Inline Banner", "desktop", S.leaderboard, "Within long content on desktop."),
];

export const AD_SLOT_COUNT = AD_SLOTS.length; // 30

const SLOTS_BY_ID: ReadonlyMap<string, AdSlotConfig> = new Map(AD_SLOTS.map((s) => [s.id, s]));

export function getAdSlot(id: string): AdSlotConfig | undefined {
  return SLOTS_BY_ID.get(id);
}

export function getAdSlotsByPlacement(placement: AdPlacement): AdSlotConfig[] {
  return AD_SLOTS.filter((s) => s.placement === placement);
}

export const AD_PLACEMENTS: readonly AdPlacement[] = [
  "header",
  "homepage",
  "tool",
  "sidebar",
  "footer",
  "mobile",
  "desktop",
];

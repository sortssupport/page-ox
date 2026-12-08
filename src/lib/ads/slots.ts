import { ALL_TOOLS } from "@/lib/tools";

/**
 * Every ad placement on the site, generated per page: 3-4 placements on each public page.
 *
 * When AdSense publisher and placement IDs are configured at build time, supported placements render
 * responsive AdSense units. Missing or invalid IDs leave the placement empty.
 *
 * Placement rules (AdSense policy): never inside or directly against the upload / download controls,
 * always labelled "Advertisement", and no ads on error pages or the admin area.
 */

export type AdPageGroup = "home" | "tool" | "listing" | "content" | "site";

export interface AdSize {
  width: number;
  /** 0 = flexible / responsive height. */
  height: number;
  label: string;
}

export interface AdSlotConfig {
  /** Unique id, e.g. "merge-pdf-sidebar". */
  id: string;
  /** Page this placement belongs to, e.g. "merge-pdf" (or "site" for site-wide slots). */
  page: string;
  pageName: string;
  group: AdPageGroup;
  /** Human name of the position on the page, e.g. "Sidebar". */
  name: string;
  size: AdSize;
  /** Default on/off; page placements are on so connecting AdSense fills the whole site. */
  enabled: boolean;
  description?: string;
}

const S = {
  responsive: { width: 0, height: 0, label: "Responsive" },
  leaderboard: { width: 728, height: 90, label: "Responsive (728x90 on desktop)" },
  rectangle: { width: 300, height: 250, label: "Rectangle 300x250" },
  halfPage: { width: 300, height: 600, label: "Half Page 300x600" },
} as const satisfies Record<string, AdSize>;

interface PositionDef {
  key: string;
  name: string;
  size: AdSize;
  description: string;
}

function placements(
  page: string,
  pageName: string,
  group: AdPageGroup,
  positions: readonly PositionDef[],
  enabled = true,
): AdSlotConfig[] {
  return positions.map((p) => ({
    id: `${page}-${p.key}`,
    page,
    pageName,
    group,
    name: p.name,
    size: p.size,
    enabled,
    description: p.description,
  }));
}

/** Tool pages: 4 placements each, all clear of the upload / processing card. */
const TOOL_POSITIONS: readonly PositionDef[] = [
  { key: "below-tool", name: "Below tool", size: S.responsive, description: "Under the tool card, before the how-to guide." },
  { key: "sidebar", name: "Sidebar", size: S.rectangle, description: "Desktop sidebar, under the privacy notes (sticky)." },
  { key: "after-content", name: "After guide", size: S.responsive, description: "After the how-to steps and FAQ." },
  { key: "bottom", name: "Bottom", size: S.leaderboard, description: "Under the related tools." },
];

/** Content pages: top, middle, bottom. */
const PAGE_POSITIONS: readonly PositionDef[] = [
  { key: "top", name: "Top", size: S.leaderboard, description: "Under the page title." },
  { key: "middle", name: "Middle", size: S.responsive, description: "Inside the page content." },
  { key: "bottom", name: "Bottom", size: S.leaderboard, description: "At the end of the page content." },
];

const CONTENT_PAGES: readonly [string, string][] = [
  ["about", "About"],
  ["contact", "Contact"],
  ["faq", "FAQ"],
  ["privacy", "Privacy Policy"],
  ["terms", "Terms of Service"],
  ["disclaimer", "Disclaimer"],
];

export const AD_SLOTS: readonly AdSlotConfig[] = [
  // Homepage (ids kept from earlier versions so saved settings carry over).
  ...[
    { id: "home-hero-below", name: "Below hero", size: S.responsive, description: "Between the hero and the popular tools." },
    { id: "home-popular-tools", name: "Popular tools", size: S.responsive, description: "Under the popular tools grid." },
    { id: "home-between-tools", name: "Between tool groups", size: S.leaderboard, description: "After the first tool category." },
    { id: "home-footer-above", name: "Above FAQ", size: S.leaderboard, description: "Before the FAQ section." },
  ].map((s): AdSlotConfig => ({ ...s, page: "home", pageName: "Homepage", group: "home", enabled: true })),

  // Listing pages.
  ...placements("tools", "All tools", "listing", [
    { key: "top", name: "Top", size: S.leaderboard, description: "Under the search box." },
    { key: "middle", name: "Middle", size: S.responsive, description: "Between tool categories." },
    { key: "bottom", name: "Bottom", size: S.leaderboard, description: "After the last category." },
  ]),
  ...placements("blog", "Blog", "listing", [
    { key: "top", name: "Top", size: S.leaderboard, description: "Under the page title." },
    { key: "middle", name: "Middle", size: S.responsive, description: "After the featured article." },
    { key: "bottom", name: "Bottom", size: S.leaderboard, description: "After the article list." },
  ]),
  ...placements("blog-article", "Blog articles (every article)", "listing", [
    { key: "top", name: "Top", size: S.leaderboard, description: "Under the article header." },
    { key: "middle", name: "Middle", size: S.responsive, description: "In the middle of the article text." },
    { key: "bottom", name: "Bottom", size: S.leaderboard, description: "After the article text." },
  ]),

  // Tool pages: one set of 4 per tool.
  ...ALL_TOOLS.flatMap((tool) => placements(tool.id, tool.name, "tool", TOOL_POSITIONS)),

  // About, contact, legal pages.
  ...CONTENT_PAGES.flatMap(([page, name]) => placements(page, name, "content", PAGE_POSITIONS)),

  // Site-wide extras in the footer (every page). Off by default to keep 3-4 ads per page.
  ...placements(
    "site",
    "Site-wide footer (every page)",
    "site",
    [
      { key: "footer-top", name: "Footer top", size: S.leaderboard, description: "Above the footer links on every page." },
      { key: "footer-bottom", name: "Footer bottom", size: S.leaderboard, description: "Below the copyright line on every page." },
    ],
    false,
  ),
];

export const AD_SLOT_COUNT = AD_SLOTS.length;

const SLOTS_BY_ID: ReadonlyMap<string, AdSlotConfig> = new Map(AD_SLOTS.map((s) => [s.id, s]));

export function getAdSlot(id: string): AdSlotConfig | undefined {
  return SLOTS_BY_ID.get(id);
}

export interface AdPageGroupInfo {
  page: string;
  pageName: string;
  group: AdPageGroup;
  slots: AdSlotConfig[];
}

/** Placements grouped by page, in registry order. */
export function getAdSlotsByPage(): AdPageGroupInfo[] {
  const pages = new Map<string, AdPageGroupInfo>();
  for (const slot of AD_SLOTS) {
    const entry = pages.get(slot.page) ?? { page: slot.page, pageName: slot.pageName, group: slot.group, slots: [] };
    entry.slots.push(slot);
    pages.set(slot.page, entry);
  }
  return [...pages.values()];
}

export const AD_GROUP_LABELS: Record<AdPageGroup, string> = {
  home: "Homepage",
  listing: "Tools list and blog",
  tool: "Tool pages",
  content: "About, contact and legal pages",
  site: "Site-wide",
};

export const AD_GROUPS: readonly AdPageGroup[] = ["home", "listing", "tool", "content", "site"];

/** AdSense ad unit ("data-ad-slot") ids are numeric. */
export const AD_UNIT_ID_RE = /^\d{6,20}$/;
/** AdSense publisher ("data-ad-client") ids. */
export const AD_CLIENT_ID_RE = /^ca-pub-\d{10,20}$/;

export function getAdSenseClientId(): string {
  const id = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "").trim();
  return AD_CLIENT_ID_RE.test(id) ? id : "";
}

/** Resolve the optional build-time ad unit configured for a supported placement. */
export function getEnvAdUnitId(slot: AdSlotConfig): string {
  if (!slot.enabled) return "";
  const id = slot.id;
  const configured = id.endsWith("-sidebar")
    ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR
    : id.endsWith("-top")
      ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP
      : process.env.NEXT_PUBLIC_ADSENSE_SLOT_BELOW;
  const value = configured?.trim() ?? "";
  return AD_UNIT_ID_RE.test(value) ? value : "";
}

/**
 * Placements that sit inside a list of cards (a "feed"), where an AdSense In-feed unit belongs.
 * Google advises against In-feed units in sidebars, so those only ever use a display unit.
 */
export const IN_FEED_SLOT_IDS: ReadonlySet<string> = new Set([
  "home-popular-tools",
  "home-between-tools",
  "tools-middle",
  "blog-middle",
]);

/** In-feed "data-ad-layout-key" values, e.g. "-ha-f+1v-4r+6l". */
export const AD_LAYOUT_KEY_RE = /^[-+a-z0-9]{1,40}$/i;

export type EnvAdUnit =
  | { adUnitId: string; format: "auto" }
  | { adUnitId: string; format: "autorelaxed" }
  | { adUnitId: string; format: "fluid"; layoutKey: string };

/**
 * End-of-content placements, where an AdSense Multiplex unit (a grid of native ads) belongs:
 * every "...-bottom" placement and the homepage spot above the FAQ.
 */
export function isEndOfContentSlot(slotId: string): boolean {
  return slotId.endsWith("-bottom") || slotId === "home-footer-above";
}

/** The build-time Multiplex unit ("autorelaxed"), when its slot ID is set and valid. */
export function getEnvMultiplexUnit(): EnvAdUnit | null {
  const adUnitId = (process.env.NEXT_PUBLIC_ADSENSE_SLOT_MULTIPLEX ?? "").trim();
  return AD_UNIT_ID_RE.test(adUnitId) ? { adUnitId, format: "autorelaxed" } : null;
}

/** The build-time In-feed unit, when both its slot ID and layout key are set and valid. */
export function getEnvInFeedUnit(): EnvAdUnit | null {
  // Literal process.env.NEXT_PUBLIC_* reads so Next inlines them into the static export.
  const adUnitId = (process.env.NEXT_PUBLIC_ADSENSE_SLOT_INFEED ?? "").trim();
  const layoutKey = (process.env.NEXT_PUBLIC_ADSENSE_INFEED_LAYOUT_KEY ?? "").trim();
  if (!AD_UNIT_ID_RE.test(adUnitId) || !AD_LAYOUT_KEY_RE.test(layoutKey)) return null;
  return { adUnitId, format: "fluid", layoutKey };
}

/**
 * The ad unit a placement renders:
 *   1. feed placements use the In-feed unit when one is configured;
 *   2. end-of-content placements use the Multiplex unit when one is configured;
 *   3. otherwise the matching display unit (TOP / SIDEBAR / BELOW);
 *   4. non-sidebar placements without a display unit fall back to the In-feed unit,
 *      so one In-feed unit is enough to fill every page.
 */
export function getEnvAdUnit(slot: AdSlotConfig): EnvAdUnit | null {
  if (!slot.enabled) return null;
  const inFeed = getEnvInFeedUnit();
  if (inFeed && IN_FEED_SLOT_IDS.has(slot.id)) return inFeed;
  const multiplex = getEnvMultiplexUnit();
  if (multiplex && isEndOfContentSlot(slot.id)) return multiplex;
  const display = getEnvAdUnitId(slot);
  if (display) return { adUnitId: display, format: "auto" };
  if (inFeed && !slot.id.endsWith("-sidebar")) return inFeed;
  return null;
}

/** The /ads.txt line that authorizes Google to sell ads for this publisher, or null for an invalid ID. */
export function buildAdsTxt(clientId: string): string | null {
  const id = clientId.trim();
  if (!AD_CLIENT_ID_RE.test(id)) return null;
  return `google.com, ${id.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`;
}

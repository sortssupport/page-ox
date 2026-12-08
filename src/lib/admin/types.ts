import type { ToolId } from "@/lib/tools";

export interface ToolAdminSettings {
  enabled: boolean;
  /** Override the built-in "popular" flag. */
  popular?: boolean;
  /** Lower numbers appear first. */
  order: number;
}

export interface AdSlotAdminSettings {
  enabled: boolean;
  /** Optional AdSense ad unit id for this placement (overrides the default ad unit). */
  adUnitId: string;
  /** Optional raw ad HTML / script snippet (overrides the AdSense unit entirely). */
  code: string;
}

export interface AdsSettings {
  /** Master switch - when false no ads render at all. */
  enabled: boolean;
  /** e.g. "ca-pub-1234567890123456". The AdSense script loads on every page once this is set. */
  adsenseClientId: string;
  /** Responsive display ad unit id ("data-ad-slot") used by every placement without its own. */
  defaultAdUnitId: string;
  slots: Record<string, AdSlotAdminSettings>;
}

export interface PageSeo {
  title?: string;
  description?: string;
  keywords?: string[];
  noindex?: boolean;
}

export interface SeoSettings {
  /** "%s" is replaced with the page title. */
  titleTemplate: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultKeywords: string[];
  ogImage: string;
  twitterHandle: string;
  /** Page-level overrides keyed by tool slug. */
  tools: Partial<Record<ToolId, PageSeo>>;
  googleVerification: string;
  robotsIndex: boolean;
}

export interface HomepageSettings {
  heroTitle: string;
  heroSubtitle: string;
  ctaLabel: string;
  showPopularTools: boolean;
  /** Tool slugs highlighted at the top of the homepage. */
  featuredTools: ToolId[];
  announcement: { enabled: boolean; text: string; href: string };
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  /** Markdown or plain text body. */
  content: string;
  coverImage?: string;
  author: string;
  tags: string[];
  published: boolean;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

export interface AdminConfig {
  /** Bump when the shape changes so stored configs can be migrated. */
  version: 1;
  tools: Record<ToolId, ToolAdminSettings>;
  ads: AdsSettings;
  seo: SeoSettings;
  homepage: HomepageSettings;
  blog: { posts: BlogPost[] };
  maintenance: { enabled: boolean; message: string };
}

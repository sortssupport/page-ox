import { AD_SLOTS } from "@/lib/ads/slots";
import { ALL_TOOLS, type ToolDefinition, type ToolId } from "@/lib/tools";
import { createDefaultAdminConfig } from "./defaults";
import type { AdminConfig, AdsSettings, BlogPost, ToolAdminSettings } from "./types";

/**
 * Pure helpers shared by the server store, the admin API and the browser.
 * Nothing here touches storage, the network or `window`.
 */

type Json = Record<string, unknown>;
const isPlainObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Recursively overlay `stored` on `defaults`; arrays and primitives from `stored` win when the type matches. */
function deepMerge<T>(defaults: T, stored: unknown): T {
  if (isPlainObject(defaults)) {
    if (!isPlainObject(stored)) return defaults;
    const out: Json = { ...defaults };
    for (const key of Object.keys(stored)) {
      out[key] = key in defaults ? deepMerge((defaults as Json)[key], stored[key]) : stored[key];
    }
    return out as T;
  }
  if (Array.isArray(defaults)) return (Array.isArray(stored) ? stored : defaults) as T;
  return (stored === undefined || stored === null || typeof stored !== typeof defaults ? defaults : stored) as T;
}

function isBlogPost(value: unknown): value is BlogPost {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.slug === "string" &&
    typeof value.title === "string" &&
    typeof value.excerpt === "string" &&
    typeof value.content === "string" &&
    typeof value.author === "string" &&
    Array.isArray(value.tags) &&
    value.tags.every((t) => typeof t === "string") &&
    typeof value.published === "boolean" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

/** Merge a possibly-partial / outdated stored config with the current defaults and drop invalid entries. */
export function normalizeAdminConfig(stored: unknown): AdminConfig {
  const merged = deepMerge(createDefaultAdminConfig(), stored);
  merged.version = 1;

  // Keep known tools only, and make sure every tool has well-formed settings.
  const toolIds = new Set<string>(ALL_TOOLS.map((t) => t.id));
  for (const key of Object.keys(merged.tools)) if (!toolIds.has(key)) delete (merged.tools as Json)[key];
  ALL_TOOLS.forEach((tool, index) => {
    const raw = merged.tools[tool.id] as Partial<ToolAdminSettings> | undefined;
    merged.tools[tool.id] = {
      enabled: typeof raw?.enabled === "boolean" ? raw.enabled : true,
      popular: typeof raw?.popular === "boolean" ? raw.popular : tool.popular,
      order: typeof raw?.order === "number" && Number.isFinite(raw.order) ? raw.order : index,
    };
  });

  const slotIds = new Set(AD_SLOTS.map((s) => s.id));
  for (const key of Object.keys(merged.ads.slots)) {
    const slot = merged.ads.slots[key];
    if (!slotIds.has(key) || !isPlainObject(slot)) {
      delete merged.ads.slots[key];
      continue;
    }
    merged.ads.slots[key] = {
      enabled: typeof slot.enabled === "boolean" ? slot.enabled : false,
      adUnitId: typeof slot.adUnitId === "string" ? slot.adUnitId.trim() : "",
      code: typeof slot.code === "string" ? slot.code : "",
    };
  }

  merged.homepage.featuredTools = merged.homepage.featuredTools.filter(
    (id): id is ToolId => typeof id === "string" && toolIds.has(id),
  );
  merged.blog.posts = merged.blog.posts.filter(isBlogPost);
  return merged;
}

/* -------------------------------------------------------------------------- */
/* Public subset                                                              */
/* -------------------------------------------------------------------------- */

/** The part of the configuration that browsers of ordinary visitors need. */
export interface PublicSiteConfig {
  tools: Record<ToolId, ToolAdminSettings>;
  ads: AdsSettings;
}

export function toPublicSiteConfig(config: AdminConfig): PublicSiteConfig {
  return { tools: config.tools, ads: config.ads };
}

/* -------------------------------------------------------------------------- */
/* Selectors                                                                  */
/* -------------------------------------------------------------------------- */

export function isToolEnabled(config: Pick<AdminConfig, "tools">, id: ToolId): boolean {
  return config.tools[id]?.enabled ?? true;
}

/** Tools that are enabled, sorted by the admin-defined order, with popular overrides applied. */
export function getConfiguredTools(config: Pick<AdminConfig, "tools">): ToolDefinition[] {
  return ALL_TOOLS.filter((tool) => isToolEnabled(config, tool.id))
    .map((tool) => ({ ...tool, popular: config.tools[tool.id]?.popular ?? tool.popular }))
    .sort((a, b) => (config.tools[a.id]?.order ?? 0) - (config.tools[b.id]?.order ?? 0));
}

export function isAdSlotActive(config: Pick<AdminConfig, "ads">, slotId: string): boolean {
  return config.ads.enabled && !!config.ads.slots[slotId]?.enabled;
}

/** What a placement will show: custom code, an AdSense unit, or nothing (not connected / switched off). */
export type AdSlotContent =
  | { kind: "code"; code: string }
  | { kind: "adsense"; clientId: string; adUnitId: string }
  | { kind: "none"; reason: "ads-off" | "slot-off" | "not-connected" };

export function resolveAdSlotContent(
  ads: AdsSettings,
  slotId: string,
  fallbackClientId = "",
): AdSlotContent {
  if (!ads.enabled) return { kind: "none", reason: "ads-off" };
  const slot = ads.slots[slotId];
  if (!slot?.enabled) return { kind: "none", reason: "slot-off" };
  const code = slot.code.trim();
  if (code) return { kind: "code", code };
  const clientId = ads.adsenseClientId.trim() || fallbackClientId.trim();
  const adUnitId = slot.adUnitId.trim() || ads.defaultAdUnitId.trim();
  if (!clientId || !adUnitId) return { kind: "none", reason: "not-connected" };
  return { kind: "adsense", clientId, adUnitId };
}

export function getPublishedPosts(config: Pick<AdminConfig, "blog">): BlogPost[] {
  return config.blog.posts
    .filter((p) => p.published)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "post"
  );
}

export type BlogPostInput = Omit<BlogPost, "id" | "createdAt" | "updatedAt" | "slug"> &
  Partial<Pick<BlogPost, "id" | "slug">>;

/**
 * Create or update a blog post (matched by id) inside `draft`. Ensures the slug is unique among admin
 * posts and does not collide with `reservedSlugs` (the built-in articles).
 */
export function applyBlogUpsert(
  draft: AdminConfig,
  input: BlogPostInput,
  options: { now: string; newId: string; reservedSlugs?: Iterable<string> },
): BlogPost {
  const reserved = new Set(options.reservedSlugs ?? []);
  const existing = input.id ? draft.blog.posts.find((p) => p.id === input.id) : undefined;
  const baseSlug = slugifyTitle(input.slug || input.title);
  let slug = baseSlug;
  let n = 2;
  while (reserved.has(slug) || draft.blog.posts.some((p) => p.slug === slug && p.id !== existing?.id)) {
    slug = `${baseSlug}-${n++}`;
  }

  if (existing) {
    Object.assign(existing, input, { slug, updatedAt: options.now });
    return existing;
  }
  const saved: BlogPost = {
    ...input,
    id: input.id ?? options.newId,
    slug,
    createdAt: options.now,
    updatedAt: options.now,
  };
  draft.blog.posts.unshift(saved);
  return saved;
}

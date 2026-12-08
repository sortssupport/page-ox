import { AD_SLOTS } from "@/lib/ads/slots";
import { ALL_TOOLS, type ToolDefinition, type ToolId } from "@/lib/tools";
import { createDefaultAdminConfig, DEFAULT_ADMIN_CONFIG } from "./defaults";
import type { AdminConfig, BlogPost } from "./types";

/**
 * Browser-side admin configuration, persisted to localStorage.
 *
 * Designed for React's `useSyncExternalStore`:
 *
 *   const config = useSyncExternalStore(subscribeAdminConfig, getAdminConfig, getServerAdminConfig);
 *
 * `getAdminConfig` returns a referentially-stable object until the config actually changes.
 * On the server (no localStorage) the defaults are returned.
 *
 * NOTE: localStorage is per-browser. Changes made in the admin panel only affect the browser that
 * made them; for site-wide settings, export the JSON (`exportAdminConfig`) and persist it
 * server-side (database / file) from a route handler.
 */

export const ADMIN_STORAGE_KEY = "pagexo:admin-config:v1";

let cache: AdminConfig | null = null;
let cachedRaw: string | null | undefined;
const listeners = new Set<() => void>();
let storageListenerAttached = false;

/* -------------------------------------------------------------------------- */
/* Merge / sanitize                                                           */
/* -------------------------------------------------------------------------- */

type Json = Record<string, unknown>;
const isPlainObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Recursively overlay `stored` on `defaults`; arrays and primitives from `stored` win. */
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

/** Merge a possibly-partial / outdated stored config with the current defaults. */
export function normalizeAdminConfig(stored: unknown): AdminConfig {
  const merged = deepMerge(createDefaultAdminConfig(), stored);
  // Drop settings for tools / slots that no longer exist, keep all known ones.
  const toolIds = new Set<string>(ALL_TOOLS.map((t) => t.id));
  for (const key of Object.keys(merged.tools)) if (!toolIds.has(key)) delete (merged.tools as Json)[key];
  const slotIds = new Set(AD_SLOTS.map((s) => s.id));
  for (const key of Object.keys(merged.ads.slots)) if (!slotIds.has(key)) delete merged.ads.slots[key];
  return merged;
}

/* -------------------------------------------------------------------------- */
/* Read / write                                                               */
/* -------------------------------------------------------------------------- */

function hasStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false; // blocked storage (private mode / cookies disabled)
  }
}

function emit(): void {
  for (const listener of Array.from(listeners)) listener();
}

/** Stable snapshot of the current config. Safe to call during render. */
export function getAdminConfig(): AdminConfig {
  if (!hasStorage()) return cache ?? DEFAULT_ADMIN_CONFIG;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(ADMIN_STORAGE_KEY);
  } catch {
    return cache ?? DEFAULT_ADMIN_CONFIG;
  }
  if (cache && raw === cachedRaw) return cache;
  cachedRaw = raw;
  if (!raw) {
    cache = DEFAULT_ADMIN_CONFIG;
  } else {
    try {
      cache = normalizeAdminConfig(JSON.parse(raw));
    } catch {
      cache = DEFAULT_ADMIN_CONFIG; // corrupted JSON -> fall back to defaults
    }
  }
  return cache;
}

/** Server snapshot for useSyncExternalStore. */
export function getServerAdminConfig(): AdminConfig {
  return DEFAULT_ADMIN_CONFIG;
}

export function subscribeAdminConfig(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined" && !storageListenerAttached) {
    storageListenerAttached = true;
    window.addEventListener("storage", (event) => {
      if (event.key === ADMIN_STORAGE_KEY || event.key === null) emit();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Persist a full config. Throws if storage is unavailable or full. */
export function saveAdminConfig(config: AdminConfig): AdminConfig {
  const normalized = normalizeAdminConfig(config);
  if (!hasStorage()) {
    cache = normalized;
    emit();
    throw new Error("Browser storage is unavailable, so settings cannot be saved.");
  }
  try {
    window.localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(normalized));
  } catch (error) {
    throw new Error("Could not save settings - browser storage is full or blocked.", { cause: error });
  }
  cache = null; // force re-read so the snapshot matches what was stored
  emit();
  return getAdminConfig();
}

/**
 * Update the config with an updater that either mutates the draft or returns a new config.
 *   updateAdminConfig((draft) => { draft.tools["merge-pdf"].enabled = false; });
 */
export function updateAdminConfig(updater: (draft: AdminConfig) => AdminConfig | void): AdminConfig {
  const draft = structuredClone(getAdminConfig());
  const result = updater(draft);
  return saveAdminConfig(result ?? draft);
}

export function resetAdminConfig(): AdminConfig {
  if (hasStorage()) {
    try {
      window.localStorage.removeItem(ADMIN_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  cache = null;
  cachedRaw = undefined;
  emit();
  return getAdminConfig();
}

export function exportAdminConfig(config: AdminConfig = getAdminConfig()): string {
  return JSON.stringify(config, null, 2);
}

/** Import a JSON string produced by exportAdminConfig. Throws a readable error for invalid input. */
export function importAdminConfig(json: string): AdminConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("That is not valid JSON.");
  }
  if (!isPlainObject(parsed) || !("tools" in parsed || "ads" in parsed || "seo" in parsed || "homepage" in parsed)) {
    throw new Error("That file does not look like a Page Xo settings export.");
  }
  return saveAdminConfig(normalizeAdminConfig(parsed));
}

/* -------------------------------------------------------------------------- */
/* Selectors & mutation helpers                                               */
/* -------------------------------------------------------------------------- */

export function isToolEnabled(config: AdminConfig, id: ToolId): boolean {
  return config.tools[id]?.enabled ?? true;
}

/** Tools that are enabled, sorted by the admin-defined order, with popular overrides applied. */
export function getConfiguredTools(config: AdminConfig = getAdminConfig()): ToolDefinition[] {
  return ALL_TOOLS.filter((tool) => isToolEnabled(config, tool.id))
    .map((tool) => ({ ...tool, popular: config.tools[tool.id]?.popular ?? tool.popular }))
    .sort((a, b) => (config.tools[a.id]?.order ?? 0) - (config.tools[b.id]?.order ?? 0));
}

export function isAdSlotActive(config: AdminConfig, slotId: string): boolean {
  return config.ads.enabled && !!config.ads.slots[slotId]?.enabled;
}

export function getPublishedPosts(config: AdminConfig = getAdminConfig()): BlogPost[] {
  return config.blog.posts
    .filter((p) => p.published)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "post"
  );
}

/** Create or update a blog post (matched by id). Ensures the slug is unique. */
export function upsertBlogPost(
  input: Omit<BlogPost, "id" | "createdAt" | "updatedAt" | "slug"> & Partial<Pick<BlogPost, "id" | "slug">>,
): BlogPost {
  let saved!: BlogPost;
  updateAdminConfig((draft) => {
    const now = new Date().toISOString();
    const existing = input.id ? draft.blog.posts.find((p) => p.id === input.id) : undefined;
    const baseSlug = slugifyTitle(input.slug || input.title);
    let slug = baseSlug;
    let n = 2;
    while (draft.blog.posts.some((p) => p.slug === slug && p.id !== existing?.id)) slug = `${baseSlug}-${n++}`;

    if (existing) {
      Object.assign(existing, input, { slug, updatedAt: now });
      saved = existing;
    } else {
      saved = {
        ...input,
        id: input.id ?? (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `post-${Date.now()}`),
        slug,
        createdAt: now,
        updatedAt: now,
      };
      draft.blog.posts.unshift(saved);
    }
  });
  return saved;
}

export function deleteBlogPost(id: string): void {
  updateAdminConfig((draft) => {
    draft.blog.posts = draft.blog.posts.filter((p) => p.id !== id);
  });
}

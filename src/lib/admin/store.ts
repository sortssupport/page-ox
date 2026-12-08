import { BLOG_POSTS } from "@/lib/blog/posts";
import { applyBlogUpsert, normalizeAdminConfig, type BlogPostInput } from "./config";
import { createDefaultAdminConfig, DEFAULT_ADMIN_CONFIG } from "./defaults";
import type { AdminConfig, BlogPost } from "./types";

/**
 * Admin-panel client for the site-wide configuration stored on the server (`/api/admin/config`).
 *
 * Designed for React's `useSyncExternalStore`:
 *
 *   const config = useSyncExternalStore(subscribeAdminConfig, getAdminConfig, getServerAdminConfig);
 *
 * Call `loadAdminConfig()` once (AdminShell does) and wait for `getAdminConfigState().status === "ready"`
 * before rendering editors, so nobody edits (and saves) the defaults by mistake.
 */

export * from "./config";

export type AdminConfigState =
  | { status: "loading"; config: AdminConfig }
  | { status: "ready"; config: AdminConfig }
  | { status: "error"; config: AdminConfig; error: string };

const LOADING_STATE: AdminConfigState = { status: "loading", config: DEFAULT_ADMIN_CONFIG };

let state: AdminConfigState = LOADING_STATE;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setState(next: AdminConfigState): void {
  state = next;
  for (const listener of Array.from(listeners)) listener();
}

async function readError(response: Response, fallback: string): Promise<string> {
  if (response.status === 401) return "Your session has expired. Sign in again.";
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string" && body.error) return body.error;
  } catch {
    /* not JSON */
  }
  return fallback;
}

/* -------------------------------------------------------------------------- */
/* Subscription                                                               */
/* -------------------------------------------------------------------------- */

export function subscribeAdminConfig(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAdminConfigState(): AdminConfigState {
  return state;
}

export function getServerAdminConfigState(): AdminConfigState {
  return LOADING_STATE;
}

/** Stable snapshot of the current config. Safe to call during render. */
export function getAdminConfig(): AdminConfig {
  return state.config;
}

/** Server snapshot for useSyncExternalStore. */
export function getServerAdminConfig(): AdminConfig {
  return DEFAULT_ADMIN_CONFIG;
}

/* -------------------------------------------------------------------------- */
/* Load / save                                                                */
/* -------------------------------------------------------------------------- */

/** Fetch the config from the server. Concurrent calls share one request. */
export function loadAdminConfig(force = false): Promise<void> {
  if (!force && (inflight || state.status === "ready")) return inflight ?? Promise.resolve();
  inflight = (async () => {
    try {
      const response = await fetch("/api/admin/config", { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new Error(await readError(response, "Could not load settings from the server."));
      const body = (await response.json()) as { config: unknown };
      setState({ status: "ready", config: normalizeAdminConfig(body.config) });
    } catch (error) {
      setState({
        status: "error",
        config: state.config,
        error: error instanceof Error ? error.message : "Could not load settings from the server.",
      });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Persist a full config on the server. Throws a readable error on failure. */
export async function saveAdminConfig(config: AdminConfig): Promise<AdminConfig> {
  const normalized = normalizeAdminConfig(config);
  let response: Response;
  try {
    response = await fetch("/api/admin/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(normalized),
    });
  } catch (error) {
    throw new Error("Could not reach the server. Check your connection and try again.", { cause: error });
  }
  if (!response.ok) throw new Error(await readError(response, "Could not save settings."));
  const body = (await response.json()) as { config: unknown };
  const saved = normalizeAdminConfig(body.config);
  setState({ status: "ready", config: saved });
  return saved;
}

/** Serializes read-modify-write updates so quick successive edits never overwrite each other. */
let updateQueue: Promise<unknown> = Promise.resolve();

/**
 * Update the config with an updater that either mutates the draft or returns a new config.
 *   await updateAdminConfig((draft) => { draft.tools["merge-pdf"].enabled = false; });
 */
export function updateAdminConfig(updater: (draft: AdminConfig) => AdminConfig | void): Promise<AdminConfig> {
  const task = updateQueue.then(() => {
    if (state.status !== "ready") throw new Error("Settings have not finished loading yet.");
    const draft = structuredClone(state.config);
    const result = updater(draft);
    return saveAdminConfig(result ?? draft);
  });
  updateQueue = task.catch(() => undefined);
  return task;
}

export function resetAdminConfig(): Promise<AdminConfig> {
  return updateAdminConfig(() => createDefaultAdminConfig());
}

export function exportAdminConfig(config: AdminConfig = getAdminConfig()): string {
  return JSON.stringify(config, null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parse a JSON string produced by exportAdminConfig. Throws a readable error for invalid input. */
export function parseAdminConfigExport(json: string): AdminConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("That is not valid JSON.");
  }
  if (!isPlainObject(parsed) || !("tools" in parsed || "ads" in parsed || "seo" in parsed || "homepage" in parsed)) {
    throw new Error("That file does not look like a Page Xo settings export.");
  }
  return normalizeAdminConfig(parsed);
}

/** Import a JSON string produced by exportAdminConfig and save it on the server. */
export function importAdminConfig(json: string): Promise<AdminConfig> {
  const parsed = parseAdminConfigExport(json);
  return updateAdminConfig(() => parsed);
}

/* -------------------------------------------------------------------------- */
/* Legacy browser-only settings                                               */
/* -------------------------------------------------------------------------- */

/** Key used by older versions, which kept settings in this browser only. */
export const LEGACY_ADMIN_STORAGE_KEY = "pagexo:admin-config:v1";

/** Settings saved by an older version in this browser's localStorage, if any. */
export function readLegacyBrowserConfig(): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(LEGACY_ADMIN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearLegacyBrowserConfig(): void {
  try {
    window.localStorage.removeItem(LEGACY_ADMIN_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/* -------------------------------------------------------------------------- */
/* Blog helpers                                                               */
/* -------------------------------------------------------------------------- */

const BUILT_IN_SLUGS = BLOG_POSTS.map((p) => p.slug);

/** Create or update a blog post (matched by id). Ensures the slug is unique. */
export async function upsertBlogPost(input: BlogPostInput): Promise<BlogPost> {
  let saved!: BlogPost;
  const newId =
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `post-${Date.now()}`;
  const config = await updateAdminConfig((draft) => {
    saved = applyBlogUpsert(draft, input, { now: new Date().toISOString(), newId, reservedSlugs: BUILT_IN_SLUGS });
  });
  return config.blog.posts.find((p) => p.id === saved.id) ?? saved;
}

export async function deleteBlogPost(id: string): Promise<void> {
  await updateAdminConfig((draft) => {
    draft.blog.posts = draft.blog.posts.filter((p) => p.id !== id);
  });
}

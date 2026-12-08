import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { normalizeAdminConfig } from "@/lib/admin/config";
import { createDefaultAdminConfig } from "@/lib/admin/defaults";
import type { AdminConfig } from "@/lib/admin/types";

/**
 * Server-side, site-wide admin configuration.
 *
 * STORAGE
 *   One JSON file, by default `<project>/data/admin-config.json`. Override with ADMIN_CONFIG_PATH
 *   (absolute, or relative to the working directory). The file is created on the first save.
 *
 *   This needs a persistent, writable disk shared by every server instance (a VPS, a container with a
 *   volume, ...). Serverless hosts with a read-only or per-instance filesystem need a database-backed
 *   implementation of `readStoredAdminConfig` / `writeAdminConfig` instead.
 *
 * CACHING
 *   Pages read the config through `getSiteConfig()`, which is cached under SITE_CONFIG_TAG. Saving via
 *   the admin API calls `revalidateTag(SITE_CONFIG_TAG)`, so visitors see changes on their next request.
 *   Cached entries also revalidate every 60 seconds, so after a deploy/restart pages that were
 *   prerendered at build time switch to the stored settings within about a minute.
 */

export const SITE_CONFIG_TAG = "site-config";

/**
 * Path of the settings file. It is runtime data, not part of the build, so the paths are marked
 * `turbopackIgnore` to keep output file tracing from pulling the whole project into the server bundle.
 */
export function getAdminConfigPath(): string {
  const configured = process.env.ADMIN_CONFIG_PATH?.trim();
  if (configured) return isAbsolute(configured) ? configured : join(/*turbopackIgnore: true*/ process.cwd(), configured);
  return join(/*turbopackIgnore: true*/ process.cwd(), "data", "admin-config.json");
}

/** Read the stored config straight from disk (no cache). Missing file → defaults. */
export async function readStoredAdminConfig(): Promise<AdminConfig> {
  let raw: string;
  try {
    raw = await readFile(/*turbopackIgnore: true*/ getAdminConfigPath(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return createDefaultAdminConfig();
    throw error;
  }
  try {
    return normalizeAdminConfig(JSON.parse(raw));
  } catch (error) {
    // Never silently replace a corrupted file: log loudly and serve defaults until an admin saves.
    console.error(`[admin] ${getAdminConfigPath()} is not valid JSON; serving default settings.`, error);
    return createDefaultAdminConfig();
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

/** Normalize and atomically persist a full config. Writes are serialized within this process. */
export function writeAdminConfig(config: unknown): Promise<AdminConfig> {
  const normalized = normalizeAdminConfig(config);
  const task = writeQueue.then(async () => {
    const path = getAdminConfigPath();
    await mkdir(/*turbopackIgnore: true*/ dirname(path), { recursive: true });
    const temp = `${path}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(/*turbopackIgnore: true*/ temp, JSON.stringify(normalized, null, 2), "utf8");
    await rename(/*turbopackIgnore: true*/ temp, /*turbopackIgnore: true*/ path);
    return normalized;
  });
  writeQueue = task.catch(() => undefined);
  return task;
}

/** Cached, site-wide config for Server Components, metadata and route handlers. */
export async function getSiteConfig(): Promise<AdminConfig> {
  "use cache";
  // Saves revalidate the tag immediately. The short window also makes prerendered pages pick up the
  // stored file after a deploy or restart (build-time HTML is generated before that file is read).
  cacheLife({ stale: 30, revalidate: 60, expire: 24 * 60 * 60 });
  cacheTag(SITE_CONFIG_TAG);
  return readStoredAdminConfig();
}

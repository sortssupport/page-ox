/**
 * Node module-resolution hook that lets the scripts/test-*.mjs integration tests import the app's
 * real TypeScript sources (Node 22.18+/24 strips the types natively):
 *   - "@/foo"  -> <repo>/src/foo
 *   - extensionless relative imports -> .ts / .tsx / index.ts
 *   - package subpaths without an "exports" map ("next/server") -> "next/server.js"
 *
 * Usage: node --import ./scripts/register-ts.mjs scripts/test-merge-pdf.mjs
 */
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs"];

/** Path prefix check; case-insensitive on Windows, where drive letters may differ in case. */
function isInside(path, dir) {
  return process.platform === "win32" ? path.toLowerCase().startsWith(dir.toLowerCase()) : path.startsWith(dir);
}

function findFile(base) {
  if (existsSync(base) && statSync(base).isFile()) return base;
  for (const ext of EXTENSIONS) if (existsSync(base + ext)) return base + ext;
  for (const ext of EXTENSIONS) {
    const index = join(base, `index${ext}`);
    if (existsSync(index)) return index;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  let base = null;
  if (specifier.startsWith("@/")) base = join(SRC, specifier.slice(2));
  else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    const parent = fileURLToPath(context.parentURL);
    if (isInside(parent, SRC)) base = resolvePath(dirname(parent), specifier);
  }
  if (base) {
    const file = findFile(base);
    if (file) return nextResolve(pathToFileURL(file).href, context);
  }
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    // Packages without an "exports" map (e.g. "next/server") need the file extension under ESM.
    const isBareSubpath = /^(@[^/]+\/)?[^./@][^/]*\/.+/.test(specifier) && !/\.[cm]?js$/.test(specifier);
    if (error?.code === "ERR_MODULE_NOT_FOUND" && isBareSubpath) return nextResolve(`${specifier}.js`, context);
    throw error;
  }
}

import { clsx, type ClassValue } from "clsx";

/* -------------------------------------------------------------------------- */
/* Class names                                                                */
/* -------------------------------------------------------------------------- */

export function cn(...classes: ClassValue[]): string {
  return clsx(classes);
}

/* -------------------------------------------------------------------------- */
/* Formatting                                                                 */
/* -------------------------------------------------------------------------- */

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${i === 0 ? value : value.toFixed(Math.max(0, decimals))} ${units[i]}`;
}

/** "My Report.pdf" -> "My Report" */
export function getBaseName(filename: string): string {
  const name = filename.replace(/^.*[\\/]/, "");
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

/** ".PDF" for "x.PDF"; "" when there is no extension. */
export function getExtension(filename: string): string {
  const name = filename.replace(/^.*[\\/]/, "");
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

/* -------------------------------------------------------------------------- */
/* Blobs & downloads                                                          */
/* -------------------------------------------------------------------------- */

/** Wrap bytes in a Blob (works around TS's Uint8Array<ArrayBufferLike> vs BlobPart typing). */
export function bytesToBlob(bytes: Uint8Array | ArrayBuffer, type = "application/pdf"): Blob {
  return new Blob([bytes as BlobPart], { type });
}

/** Trigger a browser download for a Blob. Browser-only. */
export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof document === "undefined") {
    throw new Error("downloadBlob can only be used in the browser.");
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Revoke after the browser had a chance to start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function revokeObjectUrls(urls: Iterable<string | null | undefined>): void {
  for (const url of urls) {
    if (url && url.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Progress & cancellation                                                    */
/* -------------------------------------------------------------------------- */

/** Progress callback: `percent` is 0-100. */
export type ProgressCallback = (percent: number, message?: string) => void;

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException("The operation was cancelled.", "AbortError");
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Yield to the event loop so the UI can repaint during long loops. */
export function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/* -------------------------------------------------------------------------- */
/* File validation                                                            */
/* -------------------------------------------------------------------------- */

export interface ValidateFileOptions {
  /** Accepted MIME types / extensions / wildcards, e.g. ["application/pdf", ".pdf", "image/*"]. */
  accept?: readonly string[] | string;
  /** Max size in MB. Defaults to 50. */
  maxSizeMB?: number;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export const DEFAULT_MAX_SIZE_MB = 50;

function matchesAccept(file: { name: string; type: string }, accept: readonly string[]): boolean {
  if (accept.length === 0) return true;
  const type = (file.type || "").toLowerCase();
  const ext = getExtension(file.name);
  return accept.some((raw) => {
    const rule = raw.trim().toLowerCase();
    if (!rule) return false;
    if (rule.startsWith(".")) return ext === rule;
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

export function validateFile(
  file: File,
  { accept, maxSizeMB = DEFAULT_MAX_SIZE_MB }: ValidateFileOptions = {},
): FileValidationResult {
  const acceptList =
    typeof accept === "string" ? accept.split(",") : accept ? Array.from(accept) : [];

  if (file.size === 0) {
    return { valid: false, error: `"${file.name}" is empty.` };
  }
  if (acceptList.length > 0 && !matchesAccept(file, acceptList)) {
    const readable = acceptList
      .filter((a) => a.trim().startsWith("."))
      .map((a) => a.trim().toUpperCase().replace(".", ""))
      .join(", ");
    return {
      valid: false,
      error: `"${file.name}" is not a supported file type${readable ? ` (expected: ${readable})` : ""}.`,
    };
  }
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name}" is ${formatBytes(file.size)}, which exceeds the ${maxSizeMB} MB limit.`,
    };
  }
  return { valid: true };
}

/* -------------------------------------------------------------------------- */
/* Page ranges                                                                */
/* -------------------------------------------------------------------------- */

export class PageRangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PageRangeError";
  }
}

/**
 * Parse a user page-range string into 0-based page indexes.
 *
 * Accepts 1-based numbers, ranges, and open ranges, separated by commas, semicolons or spaces:
 *   "1-3, 5, 8-"  ->  [0,1,2,4,7,8,...,pageCount-1]
 *   "all"         ->  every page
 *   "last"/"end"  ->  last page (can also be used in ranges, e.g. "5-end")
 *
 * Order is preserved and duplicates removed. Throws PageRangeError with a readable message.
 */
export function parsePageRanges(input: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new PageRangeError("The document has no pages.");
  }
  const text = input.trim().toLowerCase();
  if (!text) throw new PageRangeError("Enter at least one page number or range.");
  if (text === "all" || text === "*") return Array.from({ length: pageCount }, (_, i) => i);

  const parsePage = (token: string): number => {
    const t = token.trim();
    if (t === "last" || t === "end") return pageCount;
    if (!/^\d+$/.test(t)) throw new PageRangeError(`"${token}" is not a valid page number.`);
    const n = Number(t);
    if (n < 1 || n > pageCount) {
      throw new PageRangeError(`Page ${n} is out of range (this document has ${pageCount} pages).`);
    }
    return n;
  };

  const seen = new Set<number>();
  const result: number[] = [];
  const push = (zeroBased: number) => {
    if (!seen.has(zeroBased)) {
      seen.add(zeroBased);
      result.push(zeroBased);
    }
  };

  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const dash = part.indexOf("-");
    if (dash === -1) {
      push(parsePage(part) - 1);
      continue;
    }
    const startRaw = part.slice(0, dash);
    const endRaw = part.slice(dash + 1);
    if (!startRaw) throw new PageRangeError(`"${part}" is not a valid range.`);
    const start = parsePage(startRaw);
    const end = endRaw === "" ? pageCount : parsePage(endRaw);
    if (start > end) {
      throw new PageRangeError(`Range "${part}" is backwards - the start must not exceed the end.`);
    }
    for (let p = start; p <= end; p++) push(p - 1);
  }

  if (result.length === 0) throw new PageRangeError("No pages selected.");
  return result;
}

/** Format 0-based indexes as a compact 1-based range string, e.g. [0,1,2,4] -> "1-3, 5". */
export function formatPageRanges(indexes: readonly number[]): string {
  const sorted = Array.from(new Set(indexes)).sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i] + 1}-${sorted[j] + 1}` : `${sorted[i] + 1}`);
    i = j + 1;
  }
  return parts.join(", ");
}

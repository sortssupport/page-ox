import { degrees } from "pdf-lib";
import { copyPagesInOrder, createPdf, loadPdfLib, savePdf } from "./loadPdf";
import { normalizeRotation } from "./rotate";
import { moveItem } from "./reorder";
import type { PdfInput, PdfResult } from "./types";

/**
 * One page in the organizer's working list.
 * List order is the output order. Omitted pages are deleted.
 * Duplicates may share the same `sourceIndex`.
 */
export interface OrganizePage {
  /** Stable id for UI keys and selection. */
  id: string;
  /** 0-based index of the page in the source PDF. */
  sourceIndex: number;
  /** Extra clockwise rotation on top of the page's existing rotation (multiple of 90). */
  rotation: number;
}

let organizeIdSeq = 0;

function nextOrganizeId(prefix = "page"): string {
  organizeIdSeq += 1;
  return `${prefix}-${organizeIdSeq}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Build the initial organizer state for a document. */
export function createOrganizePages(pageCount: number): OrganizePage[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    id: nextOrganizeId(`src${i}`),
    sourceIndex: i,
    rotation: 0,
  }));
}

export function moveOrganizePage(pages: readonly OrganizePage[], fromIndex: number, toIndex: number): OrganizePage[] {
  return moveItem(pages, fromIndex, toIndex);
}

/** Rotate every page whose id is in `ids` (or all pages when `ids` is empty and `allIfEmpty`). */
export function rotateOrganizePages(
  pages: readonly OrganizePage[],
  ids: readonly string[],
  angle: number,
  options: { allIfEmpty?: boolean } = {},
): OrganizePage[] {
  const target =
    ids.length === 0 && options.allIfEmpty
      ? new Set(pages.map((p) => p.id))
      : new Set(ids);
  if (target.size === 0) return pages.slice();
  return pages.map((p) =>
    target.has(p.id) ? { ...p, rotation: normalizeRotation(p.rotation + angle) } : p,
  );
}

export function rotateAllOrganizePages(pages: readonly OrganizePage[], angle: number): OrganizePage[] {
  return rotateOrganizePages(pages, [], angle, { allIfEmpty: true });
}

export function rotateOrganizePage(pages: readonly OrganizePage[], id: string, angle: number): OrganizePage[] {
  return rotateOrganizePages(pages, [id], angle);
}

/** Remove pages by id. At least one page must remain. */
export function deleteOrganizePages(pages: readonly OrganizePage[], ids: readonly string[]): OrganizePage[] {
  if (ids.length === 0) return pages.slice();
  const remove = new Set(ids);
  const next = pages.filter((p) => !remove.has(p.id));
  if (next.length === 0) throw new Error("At least one page must remain in the document.");
  return next;
}

/** Soft-delete toggle kept for callers that mark pages visually (maps to hard remove / restore via history). */
export function toggleDeleteOrganizePage(pages: readonly OrganizePage[], id: string): OrganizePage[] {
  const exists = pages.some((p) => p.id === id);
  if (!exists) return pages.slice();
  return deleteOrganizePages(pages, [id]);
}

/** Keep only the listed ids, preserving relative order. */
export function keepOnlyOrganizePages(pages: readonly OrganizePage[], ids: readonly string[]): OrganizePage[] {
  if (ids.length === 0) throw new Error("Select at least one page to keep.");
  const keep = new Set(ids);
  const next = pages.filter((p) => keep.has(p.id));
  if (next.length === 0) throw new Error("Select at least one page to keep.");
  return next;
}

/** Duplicate each listed page immediately after itself (right-to-left so indexes stay stable). */
export function duplicateOrganizePages(pages: readonly OrganizePage[], ids: readonly string[]): OrganizePage[] {
  if (ids.length === 0) return pages.slice();
  const duplicateIds = new Set(ids);
  const next: OrganizePage[] = [];
  for (const page of pages) {
    next.push(page);
    if (duplicateIds.has(page.id)) {
      next.push({
        ...page,
        id: nextOrganizeId(`dup${page.sourceIndex}`),
      });
    }
  }
  return next;
}

export function duplicateOrganizePage(pages: readonly OrganizePage[], id: string): OrganizePage[] {
  return duplicateOrganizePages(pages, [id]);
}

export function countActiveOrganizePages(pages: readonly OrganizePage[]): number {
  return pages.length;
}

/** True when the list is identical to the untouched document. */
export function isOrganizeUnchanged(pages: readonly OrganizePage[], pageCount: number): boolean {
  return (
    pages.length === pageCount &&
    pages.every((p, i) => p.sourceIndex === i && p.rotation === 0)
  );
}

/** Human-readable output sequence from source page numbers (1-based). */
export function formatOrganizeSequence(pages: readonly OrganizePage[], max = 24): string {
  if (pages.length === 0) return "";
  const preview = pages.slice(0, max).map((p) => {
    const base = String(p.sourceIndex + 1);
    return p.rotation ? `${base}(${p.rotation}°)` : base;
  });
  const suffix = pages.length > max ? ` … (+${pages.length - max})` : "";
  return preview.join(" → ") + suffix;
}

function applyOrganizePages(sourcePageCount: number, pages: readonly OrganizePage[]): OrganizePage[] {
  if (pages.length === 0) throw new Error("At least one page must remain in the document.");
  for (const p of pages) {
    if (!Number.isInteger(p.sourceIndex) || p.sourceIndex < 0 || p.sourceIndex >= sourcePageCount) {
      throw new RangeError(
        `Page ${p.sourceIndex + 1} is out of range (this document has ${sourcePageCount} pages).`,
      );
    }
  }
  return pages.slice();
}

/**
 * Apply reorder + rotate + delete + duplicate in a single pass.
 * Output contains `pages` in list order; each page's extra rotation is written via pdf-lib.
 */
export async function organizePdf(input: PdfInput, pages: readonly OrganizePage[]): Promise<PdfResult> {
  const source = await loadPdfLib(input);
  const active = applyOrganizePages(source.getPageCount(), pages);

  const out = await createPdf();
  const copied = await copyPagesInOrder(
    out,
    source,
    active.map((p) => p.sourceIndex),
  );
  copied.forEach((page, i) => {
    const extra = normalizeRotation(active[i].rotation);
    if (extra !== 0) {
      page.setRotation(degrees(normalizeRotation(page.getRotation().angle + extra)));
    }
    out.addPage(page);
  });
  return { blob: await savePdf(out), pageCount: copied.length };
}

/**
 * Extract a subset of the current organized list (with rotations) into a new PDF.
 * Does not mutate the working document — callers download the blob separately.
 */
export async function extractOrganizedPages(
  input: PdfInput,
  pages: readonly OrganizePage[],
  ids: readonly string[],
): Promise<PdfResult> {
  if (ids.length === 0) throw new Error("Select at least one page to extract.");
  const idSet = new Set(ids);
  const subset = pages.filter((p) => idSet.has(p.id));
  if (subset.length === 0) throw new Error("Select at least one page to extract.");
  return organizePdf(input, subset);
}

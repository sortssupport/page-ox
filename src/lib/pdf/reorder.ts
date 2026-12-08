import { copyPagesInOrder, createPdf, loadPdfLib, savePdf } from "./loadPdf";
import type { PdfInput, PdfResult } from "./types";

export interface ReorderOptions {
  /**
   * Allow `order` to omit pages (they are dropped) or repeat pages (they are duplicated).
   * By default `order` must be an exact permutation of all pages.
   */
  allowSubset?: boolean;
}

/** Validate that `order` is a permutation of 0..pageCount-1. */
export function isPermutation(order: readonly number[], pageCount: number): boolean {
  if (order.length !== pageCount) return false;
  const seen = new Set<number>();
  for (const i of order) {
    if (!Number.isInteger(i) || i < 0 || i >= pageCount || seen.has(i)) return false;
    seen.add(i);
  }
  return true;
}

/**
 * Reorder pages. `order[k]` is the 0-based source page that will become page k+1 of the output.
 * Example: [2, 0, 1] puts the third page first.
 */
export async function reorderPages(
  input: PdfInput,
  order: readonly number[],
  options: ReorderOptions = {},
): Promise<PdfResult> {
  const source = await loadPdfLib(input);
  const pageCount = source.getPageCount();

  if (order.length === 0) throw new Error("The new page order is empty.");
  for (const i of order) {
    if (!Number.isInteger(i) || i < 0 || i >= pageCount) {
      throw new RangeError(`Page ${i + 1} is out of range (this document has ${pageCount} pages).`);
    }
  }
  if (!options.allowSubset && !isPermutation(order, pageCount)) {
    throw new Error(`The new order must include each of the ${pageCount} pages exactly once.`);
  }

  const out = await createPdf();
  const copied = await copyPagesInOrder(out, source, order);
  for (const page of copied) out.addPage(page);
  return { blob: await savePdf(out), pageCount: copied.length };
}

/** Immutable array move helper for drag-and-drop UIs. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice();
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

import { createPdf, loadPdfLib, resolvePageSelection, savePdf } from "./loadPdf";
import type { PageSelection, PdfInput, PdfResult } from "./types";

export interface DeletePagesResult extends PdfResult {
  /** 0-based indexes that were removed. */
  deletedIndexes: number[];
  /** 0-based indexes that remain, in document order. */
  remainingIndexes: number[];
}

/** Remove the selected pages. At least one page must remain. Order of kept pages is preserved. */
export async function deletePages(input: PdfInput, pages: PageSelection): Promise<DeletePagesResult> {
  const source = await loadPdfLib(input);
  const total = source.getPageCount();
  const deletedIndexes = resolvePageSelection(pages, total);
  const toDelete = new Set(deletedIndexes);
  if (toDelete.size === 0) throw new Error("Select at least one page to delete.");
  if (toDelete.size >= total) throw new Error("You can't delete every page — at least one page must remain.");

  // Copy kept pages into a fresh document (drops orphaned resources from deleted pages).
  const remainingIndexes = source.getPageIndices().filter((i) => !toDelete.has(i));
  const out = await createPdf();
  const copied = await out.copyPages(source, remainingIndexes);
  for (const page of copied) out.addPage(page);

  return {
    blob: await savePdf(out),
    pageCount: copied.length,
    deletedIndexes: [...toDelete].sort((a, b) => a - b),
    remainingIndexes,
  };
}

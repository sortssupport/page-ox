import { copyPagesInOrder, createPdf, loadPdfLib, resolvePageSelection, savePdf } from "./loadPdf";
import { zipFiles, type SplitPart } from "./split";
import type { BasePdfOptions, PageSelection, PdfInput, PdfResult } from "./types";
import { formatPageRanges, getBaseName, parsePageRanges, throwIfAborted, yieldToMain } from "@/lib/utils";

export interface ExtractPagesOptions {
  /**
   * Keep the order in which pages were selected (default). When false, pages are output in
   * ascending document order.
   */
  keepSelectionOrder?: boolean;
}

/** Create a new PDF containing only the selected pages (dimensions & rotation preserved via copy). */
export async function extractPages(
  input: PdfInput,
  pages: PageSelection,
  options: ExtractPagesOptions = {},
): Promise<PdfResult> {
  const source = await loadPdfLib(input);
  let indexes = resolvePageSelection(pages, source.getPageCount());
  if (indexes.length === 0) throw new Error("Select at least one page to extract.");
  if (options.keepSelectionOrder === false) indexes = [...new Set(indexes)].sort((a, b) => a - b);

  const out = await createPdf();
  const copied = await copyPagesInOrder(out, source, indexes);
  for (const page of copied) out.addPage(page);
  return { blob: await savePdf(out), pageCount: copied.length };
}

export type ExtractOutputMode =
  /** One PDF with every selected page. */
  | "combined"
  /** One PDF per selected page. */
  | "separate"
  /** One PDF per custom range string (e.g. "1-3", "5, 8-10"). */
  | "ranges";

export interface ExtractPartsOptions extends BasePdfOptions {
  baseName?: string;
  mode: ExtractOutputMode;
  /** 0-based page indexes (combined / separate). */
  pages?: readonly number[];
  /** Keep click/type order for combined mode. Default true. */
  keepSelectionOrder?: boolean;
  /** Range strings for mode "ranges". */
  ranges?: readonly string[];
}

export type ExtractPart = SplitPart;

/**
 * Extract pages into one or more PDFs.
 * Page size and orientation come from pdf-lib copyPages (content is not re-rendered).
 */
export async function extractToParts(input: PdfInput, options: ExtractPartsOptions): Promise<ExtractPart[]> {
  const { onProgress, signal, mode } = options;
  const baseName =
    options.baseName ??
    (typeof File !== "undefined" && input instanceof File ? getBaseName(input.name) : "document");

  const source = await loadPdfLib(input);
  const pageCount = source.getPageCount();

  let groups: number[][];
  switch (mode) {
    case "combined": {
      if (!options.pages || options.pages.length === 0) {
        throw new Error("Select at least one page to extract.");
      }
      let indexes = resolvePageSelection(options.pages, pageCount);
      if (options.keepSelectionOrder === false) indexes = [...new Set(indexes)].sort((a, b) => a - b);
      groups = [indexes];
      break;
    }
    case "separate": {
      if (!options.pages || options.pages.length === 0) {
        throw new Error("Select at least one page to extract.");
      }
      const indexes = resolvePageSelection(options.pages, pageCount);
      groups = indexes.map((i) => [i]);
      break;
    }
    case "ranges": {
      if (!options.ranges || options.ranges.length === 0) {
        throw new Error("Enter at least one page range.");
      }
      groups = options.ranges.map((range) => parsePageRanges(range, pageCount));
      break;
    }
  }

  const parts: ExtractPart[] = [];
  const pad = String(groups.length).length;
  for (let g = 0; g < groups.length; g++) {
    throwIfAborted(signal);
    const indexes = groups[g];
    if (indexes.length === 0) throw new Error(`Output file ${g + 1} has no pages.`);

    const out = await createPdf();
    const copied = await copyPagesInOrder(out, source, indexes);
    for (const page of copied) out.addPage(page);
    const blob = await savePdf(out);
    const label = formatPageRanges(indexes);
    const suffix =
      mode === "separate"
        ? `page_${indexes[0] + 1}`
        : mode === "combined"
          ? `pages_${label.replace(/, /g, "_")}`
          : `part_${String(g + 1).padStart(pad, "0")}_pages_${label.replace(/, /g, "_")}`;

    parts.push({
      filename: `${baseName}_${suffix}.pdf`,
      blob,
      pageIndexes: indexes,
      label,
    });
    onProgress?.(Math.round(((g + 1) / groups.length) * 100), `Created file ${g + 1} of ${groups.length}`);
    await yieldToMain();
  }

  return dedupeFilenames(parts);
}

function dedupeFilenames(parts: ExtractPart[]): ExtractPart[] {
  const used = new Map<string, number>();
  return parts.map((part) => {
    const count = used.get(part.filename) ?? 0;
    used.set(part.filename, count + 1);
    if (count === 0) return part;
    return { ...part, filename: part.filename.replace(/\.pdf$/i, `_${count + 1}.pdf`) };
  });
}

/** ZIP extract parts for multi-file download. */
export function zipExtractParts(parts: readonly ExtractPart[], onProgress?: (percent: number) => void): Promise<Blob> {
  return zipFiles(parts, onProgress);
}

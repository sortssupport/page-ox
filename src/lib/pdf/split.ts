import JSZip from "jszip";
import { createPdf, loadPdfLib, savePdf } from "./loadPdf";
import type { BasePdfOptions, PdfInput } from "./types";
import { formatPageRanges, getBaseName, parsePageRanges, throwIfAborted, yieldToMain } from "@/lib/utils";

export type SplitOptions = BasePdfOptions & {
  /** Used for output file names. Defaults to "document". */
  baseName?: string;
} & (
    | {
        /** One PDF per page. */
        mode: "single";
      }
    | {
        /** One PDF per entry. Each entry is a range string like "1-3" or "1,4,6-8". */
        mode: "ranges";
        ranges: readonly string[];
      }
    | {
        /** One PDF per N consecutive pages. */
        mode: "every";
        everyN: number;
      }
    | {
        /**
         * Split only the given 0-based pages.
         * When `group` is true (default false), all selected pages go into one PDF;
         * otherwise each selected page becomes its own file.
         */
        mode: "pages";
        pages: readonly number[];
        group?: boolean;
      }
  );

export interface SplitPart {
  /** Suggested file name, e.g. "report_pages_1-3.pdf". */
  filename: string;
  blob: Blob;
  /** 0-based source pages included in this part. */
  pageIndexes: number[];
  /** Human-readable 1-based range, e.g. "1-3, 5". */
  label: string;
}

/** Split a PDF into several PDFs. */
export async function splitPdf(input: PdfInput, options: SplitOptions): Promise<SplitPart[]> {
  const { onProgress, signal } = options;
  const baseName = options.baseName ?? (typeof File !== "undefined" && input instanceof File ? getBaseName(input.name) : "document");
  const source = await loadPdfLib(input);
  const pageCount = source.getPageCount();

  let groups: number[][];
  switch (options.mode) {
    case "single":
      groups = source.getPageIndices().map((i) => [i]);
      break;
    case "every": {
      const n = Math.floor(options.everyN);
      if (!Number.isFinite(n) || n < 1) throw new Error("Pages per file must be at least 1.");
      groups = [];
      for (let start = 0; start < pageCount; start += n) {
        groups.push(source.getPageIndices().slice(start, start + n));
      }
      break;
    }
    case "ranges": {
      if (options.ranges.length === 0) throw new Error("Enter at least one page range.");
      groups = options.ranges.map((range) => parsePageRanges(range, pageCount));
      break;
    }
    case "pages": {
      if (options.pages.length === 0) throw new Error("Select at least one page to split.");
      for (const index of options.pages) {
        if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
          throw new RangeError(`Page ${index + 1} is out of range (this document has ${pageCount} pages).`);
        }
      }
      groups = options.group ? [Array.from(options.pages)] : options.pages.map((i) => [i]);
      break;
    }
  }

  const parts: SplitPart[] = [];
  const pad = String(groups.length).length;
  for (let g = 0; g < groups.length; g++) {
    throwIfAborted(signal);
    const indexes = groups[g];
    const out = await createPdf();
    const pages = await out.copyPages(source, indexes);
    for (const page of pages) out.addPage(page);
    const blob = await savePdf(out);
    const label = formatPageRanges(indexes);
    const suffix =
      options.mode === "single" || (options.mode === "pages" && !options.group)
        ? `page_${indexes[0] + 1}`
        : options.mode === "every"
          ? `part_${String(g + 1).padStart(pad, "0")}_pages_${label.replace(/, /g, "_")}`
          : `pages_${label.replace(/, /g, "_")}`;
    parts.push({ filename: `${baseName}_${suffix}.pdf`, blob, pageIndexes: indexes, label });
    onProgress?.(Math.round(((g + 1) / groups.length) * 100), `Created file ${g + 1} of ${groups.length}`);
    await yieldToMain();
  }
  return dedupeFilenames(parts);
}

function dedupeFilenames(parts: SplitPart[]): SplitPart[] {
  const used = new Map<string, number>();
  return parts.map((part) => {
    const count = used.get(part.filename) ?? 0;
    used.set(part.filename, count + 1);
    if (count === 0) return part;
    return { ...part, filename: part.filename.replace(/\.pdf$/i, `_${count + 1}.pdf`) };
  });
}

/** Bundle named blobs into a ZIP archive. */
export async function zipFiles(
  files: readonly { filename: string; blob: Blob }[],
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const zip = new JSZip();
  for (const file of files) zip.file(file.filename, file.blob);
  return zip.generateAsync(
    { type: "blob", compression: "STORE", mimeType: "application/zip" },
    (meta) => onProgress?.(Math.round(meta.percent)),
  );
}

/** Convenience: ZIP the parts returned by splitPdf. */
export function zipSplitParts(parts: readonly SplitPart[], onProgress?: (percent: number) => void): Promise<Blob> {
  return zipFiles(parts, onProgress);
}

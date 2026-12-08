import { destroyPdfJs, loadPdfJs } from "./loadPdf";
import { canvasToBlob, releaseCanvas, renderPageToCanvas } from "./preview";
import { zipFiles } from "./split";
import type { BasePdfOptions, PageSelection, PdfInput } from "./types";
import { getBaseName, parsePageRanges, throwIfAborted, yieldToMain } from "@/lib/utils";

/** Preset DPI choices shown in the UI. */
export const PNG_DPI_OPTIONS = [
  { value: 72, label: "72 DPI — small preview" },
  { value: 96, label: "96 DPI — screen" },
  { value: 150, label: "150 DPI — standard" },
  { value: 200, label: "200 DPI — sharp" },
  { value: 300, label: "300 DPI — print" },
] as const;

export interface PdfToPngOptions extends BasePdfOptions {
  dpi?: number;
  pages?: PageSelection;
  password?: string;
  baseName?: string;
  maxSizeMB?: number;
}

export interface PngPage {
  pageNumber: number;
  filename: string;
  blob: Blob;
  width: number;
  height: number;
  dpi: number;
  scale: number;
}

function normalizeDpi(dpi: number): number {
  if (!Number.isFinite(dpi)) return 150;
  return Math.min(600, Math.max(36, Math.round(dpi)));
}

function resolveIndexes(pages: PageSelection | undefined, pageCount: number): number[] {
  if (pages === undefined) return Array.from({ length: pageCount }, (_, index) => index);
  if (typeof pages === "string") {
    return pages.trim() ? parsePageRanges(pages, pageCount) : Array.from({ length: pageCount }, (_, index) => index);
  }
  const indexes = Array.from(pages);
  for (const index of indexes) {
    if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
      throw new RangeError(`Page ${index + 1} is out of range (this document has ${pageCount} pages).`);
    }
  }
  return indexes;
}

/** Render selected PDF pages to lossless PNG images in the browser. */
export async function pdfToPng(input: PdfInput, options: PdfToPngOptions = {}): Promise<PngPage[]> {
  const { signal, onProgress, password, maxSizeMB } = options;
  const dpi = normalizeDpi(options.dpi ?? 150);
  const baseName =
    options.baseName ?? (typeof File !== "undefined" && input instanceof File ? getBaseName(input.name) : "page");
  const doc = await loadPdfJs(input, { password, maxSizeMB });

  try {
    const indexes = resolveIndexes(options.pages, doc.numPages);
    if (indexes.length === 0) throw new Error("Select at least one page to convert.");

    const pad = String(doc.numPages).length;
    const results: PngPage[] = [];
    for (let position = 0; position < indexes.length; position++) {
      throwIfAborted(signal);
      const index = indexes[position];
      onProgress?.(
        Math.round((position / indexes.length) * 100),
        `Converting page ${index + 1} of ${doc.numPages}`,
      );
      const page = await doc.getPage(index + 1);
      try {
        const rendered = await renderPageToCanvas(page, { scale: dpi / 72, background: "#ffffff" });
        try {
          const raw = await canvasToBlob(rendered.canvas, "image/png");
          const blob = raw.type === "image/png" ? raw : new Blob([raw], { type: "image/png" });
          results.push({
            pageNumber: index + 1,
            filename: `${baseName}_page_${String(index + 1).padStart(pad, "0")}.png`,
            blob,
            width: rendered.canvas.width,
            height: rendered.canvas.height,
            dpi,
            scale: rendered.scale,
          });
        } finally {
          releaseCanvas(rendered.canvas);
        }
      } finally {
        page.cleanup();
      }
      await yieldToMain();
    }

    onProgress?.(100, `Converted ${results.length} ${results.length === 1 ? "page" : "pages"}`);
    return results;
  } finally {
    await destroyPdfJs(doc);
  }
}

export function zipPngPages(pages: readonly PngPage[], onProgress?: (percent: number) => void): Promise<Blob> {
  return zipFiles(
    pages.map((page) => ({ filename: page.filename, blob: page.blob })),
    onProgress,
  );
}

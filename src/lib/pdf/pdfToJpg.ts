import { destroyPdfJs, loadPdfJs } from "./loadPdf";
import { canvasToBlob, releaseCanvas, renderPageToCanvas } from "./preview";
import { zipFiles } from "./split";
import type { BasePdfOptions, PageSelection, PdfInput } from "./types";
import { getBaseName, parsePageRanges, throwIfAborted, yieldToMain } from "@/lib/utils";

/** Preset DPI choices shown in the UI. */
export const JPG_DPI_OPTIONS = [
  { value: 72, label: "72 DPI — small preview" },
  { value: 96, label: "96 DPI — screen" },
  { value: 150, label: "150 DPI — standard" },
  { value: 200, label: "200 DPI — sharp" },
  { value: 300, label: "300 DPI — print" },
] as const;

export type JpgDpi = (typeof JPG_DPI_OPTIONS)[number]["value"];

export interface PdfToJpgOptions extends BasePdfOptions {
  /** JPEG quality, 0.1–1 (10%–100%). Default 0.85. */
  quality?: number;
  /** Render resolution in DPI (72 = native PDF size). Default 150. */
  dpi?: number;
  /** Pages to convert: 0-based indexes or a range string. Default: all pages. */
  pages?: PageSelection;
  /** Password for encrypted PDFs. */
  password?: string;
  /** Base name for generated files. Defaults to the input file name or "page". */
  baseName?: string;
  maxSizeMB?: number;
}

export interface JpgPage {
  /** 1-based page number in the source PDF. */
  pageNumber: number;
  filename: string;
  blob: Blob;
  /** Pixel size of the image. */
  width: number;
  height: number;
  /** DPI requested for rendering. */
  dpi: number;
  /** JPEG quality used (0.1–1). */
  quality: number;
  /** Actual canvas scale after max-pixel clamping. */
  scale: number;
}

/** Clamp UI percent (10–100) or fraction (0.1–1) to a JPEG quality fraction. */
export function normalizeJpgQuality(quality: number): number {
  if (!Number.isFinite(quality)) return 0.85;
  const fraction = quality > 1 ? quality / 100 : quality;
  return Math.min(1, Math.max(0.1, Math.round(fraction * 100) / 100));
}

/** Clamp DPI to a safe rendering range. */
export function normalizeJpgDpi(dpi: number): number {
  if (!Number.isFinite(dpi)) return 150;
  return Math.min(600, Math.max(36, Math.round(dpi)));
}

/** True when bytes start with a JPEG SOI marker (FF D8 FF). */
export function isJpegMagic(bytes: ArrayBuffer | Uint8Array): boolean {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return view.length >= 3 && view[0] === 0xff && view[1] === 0xd8 && view[2] === 0xff;
}

async function assertJpegBlob(blob: Blob): Promise<Blob> {
  const header = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
  if (!isJpegMagic(header)) {
    throw new Error("The browser produced an invalid JPEG. Try a lower resolution or another browser.");
  }
  if (blob.type && blob.type !== "image/jpeg" && blob.type !== "image/jpg") {
    // Some engines omit or mis-label type; wrap with the correct MIME.
    return new Blob([blob], { type: "image/jpeg" });
  }
  if (!blob.type) return new Blob([blob], { type: "image/jpeg" });
  return blob;
}

function resolveIndexes(pages: PageSelection | undefined, pageCount: number): number[] {
  if (pages === undefined) return Array.from({ length: pageCount }, (_, i) => i);
  if (typeof pages === "string") {
    const trimmed = pages.trim();
    if (!trimmed) return Array.from({ length: pageCount }, (_, i) => i);
    return parsePageRanges(trimmed, pageCount);
  }
  const indexes = Array.from(pages);
  for (const index of indexes) {
    if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
      throw new RangeError(`Page ${index + 1} is out of range (this document has ${pageCount} pages).`);
    }
  }
  return indexes;
}

/** Expected pixel size for a PDF page (in points) at a given DPI, before canvas clamping. */
export function expectedJpgSize(pointsWidth: number, pointsHeight: number, dpi: number): { width: number; height: number } {
  const scale = normalizeJpgDpi(dpi) / 72;
  return {
    width: Math.max(1, Math.round(pointsWidth * scale)),
    height: Math.max(1, Math.round(pointsHeight * scale)),
  };
}

/** Render PDF pages to JPEG images using PDF.js + canvas (main thread or worker). */
export async function pdfToJpg(input: PdfInput, options: PdfToJpgOptions = {}): Promise<JpgPage[]> {
  const { signal, onProgress, password, maxSizeMB } = options;
  const quality = normalizeJpgQuality(options.quality ?? 0.85);
  const dpi = normalizeJpgDpi(options.dpi ?? 150);
  const baseName =
    options.baseName ?? (typeof File !== "undefined" && input instanceof File ? getBaseName(input.name) : "page");

  const doc = await loadPdfJs(input, { password, maxSizeMB });
  try {
    const indexes = resolveIndexes(options.pages, doc.numPages);
    if (indexes.length === 0) throw new Error("Select at least one page to convert.");

    const pad = String(doc.numPages).length;
    const results: JpgPage[] = [];

    for (let n = 0; n < indexes.length; n++) {
      throwIfAborted(signal);
      const index = indexes[n];
      onProgress?.(Math.round((n / indexes.length) * 100), `Converting page ${index + 1} of ${doc.numPages}`);

      const page = await doc.getPage(index + 1);
      try {
        const rendered = await renderPageToCanvas(page, { scale: dpi / 72, background: "#ffffff" });
        try {
          const raw = await canvasToBlob(rendered.canvas, "image/jpeg", quality);
          const blob = await assertJpegBlob(raw);
          results.push({
            pageNumber: index + 1,
            filename: `${baseName}_page_${String(index + 1).padStart(pad, "0")}.jpg`,
            blob,
            width: rendered.canvas.width,
            height: rendered.canvas.height,
            dpi,
            quality,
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

/** Bundle converted pages into a ZIP. */
export function zipJpgPages(pages: readonly JpgPage[], onProgress?: (percent: number) => void): Promise<Blob> {
  return zipFiles(
    pages.map((page) => ({ filename: page.filename, blob: page.blob })),
    onProgress,
  );
}

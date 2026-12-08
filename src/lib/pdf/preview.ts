import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { destroyPdfJs, loadPdfJs, type LoadPdfJsOptions } from "./loadPdf";
import type { PdfInput } from "./types";
import { revokeObjectUrls, throwIfAborted, yieldToMain, type ProgressCallback } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Canvas helpers (browser only)                                              */
/* -------------------------------------------------------------------------- */

/** Browsers refuse canvases above roughly this many pixels (iOS Safari ~16.7M). */
export const MAX_CANVAS_PIXELS = 16_000_000;

/** Reduce `scale` if rendering at it would exceed the max canvas size. */
export function clampScale(width: number, height: number, scale: number, maxPixels = MAX_CANVAS_PIXELS): number {
  const pixels = width * scale * (height * scale);
  if (pixels <= maxPixels) return scale;
  return scale * Math.sqrt(maxPixels / pixels);
}

export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

/** Create a canvas in a window or Worker (OffscreenCanvas). */
export function createCanvas(width: number, height: number): AnyCanvas {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(w, h);
  }
  throw new Error("Canvas rendering is only available in the browser.");
}

/** Free a canvas's backing store sooner than waiting for GC (matters on iOS). */
export function releaseCanvas(canvas: AnyCanvas): void {
  canvas.width = 0;
  canvas.height = 0;
}

export async function canvasToBlob(canvas: AnyCanvas, type = "image/jpeg", quality = 0.9): Promise<Blob> {
  if ("convertToBlob" in canvas && typeof canvas.convertToBlob === "function") {
    return canvas.convertToBlob({ type, quality });
  }
  return new Promise((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The browser could not encode the image."))),
      type,
      quality,
    );
  });
}

export interface RenderPageOptions {
  /** CSS-pixel scale: 1 = 72 DPI, 2 = 144 DPI. Clamped to the max canvas size. */
  scale: number;
  /** Background colour painted under the page (JPEG has no alpha). Default white. */
  background?: string;
  maxPixels?: number;
  /** Extra clockwise rotation added to the page's own rotation. */
  rotation?: number;
}

export interface RenderedPage {
  canvas: AnyCanvas;
  /** Final scale used after clamping. */
  scale: number;
  /** Page size in PDF points (rotation applied). */
  pointsWidth: number;
  pointsHeight: number;
}

/** Render a pdf.js page into a new canvas. Caller should releaseCanvas() when done. */
export async function renderPageToCanvas(page: PDFPageProxy, options: RenderPageOptions): Promise<RenderedPage> {
  const rotation = options.rotation !== undefined ? (page.rotate + options.rotation) % 360 : undefined;
  const base = page.getViewport({ scale: 1, rotation });
  const scale = clampScale(base.width, base.height, options.scale, options.maxPixels);
  const viewport = page.getViewport({ scale, rotation });

  const canvas = createCanvas(viewport.width, viewport.height);
  const context = canvas.getContext("2d", { alpha: false }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!context) throw new Error("Could not create a drawing surface in this browser.");
  context.fillStyle = options.background ?? "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);

  // pdf.js accepts HTMLCanvasElement; OffscreenCanvas is supported in modern browsers/workers.
  await page.render({
    canvas: canvas as HTMLCanvasElement,
    canvasContext: context as CanvasRenderingContext2D,
    viewport,
    background: options.background ?? "#ffffff",
  }).promise;
  return { canvas, scale, pointsWidth: base.width, pointsHeight: base.height };
}

/* -------------------------------------------------------------------------- */
/* Thumbnails                                                                 */
/* -------------------------------------------------------------------------- */

export interface PageThumbnail {
  /** 0-based page index. */
  pageIndex: number;
  /** Object URL for an <img src>. Release with revokeThumbnails(). */
  url: string;
  /** Pixel size of the thumbnail image. */
  width: number;
  height: number;
  /** Page size in PDF points. */
  pointsWidth: number;
  pointsHeight: number;
}

export interface ThumbnailOptions {
  /** Target thumbnail width in CSS pixels. Default 200. */
  width?: number;
  /** Device pixel ratio multiplier for sharper thumbnails. Default min(devicePixelRatio, 2). */
  pixelRatio?: number;
  /** JPEG quality 0-1. Default 0.7. */
  quality?: number;
}

/** Render one page of an already-open document as a thumbnail. */
export async function renderPageThumbnail(
  doc: PDFDocumentProxy,
  pageIndex: number,
  options: ThumbnailOptions = {},
): Promise<PageThumbnail> {
  const { width = 200, quality = 0.7 } = options;
  const pixelRatio =
    options.pixelRatio ?? (typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1);
  if (pageIndex < 0 || pageIndex >= doc.numPages) {
    throw new RangeError(`Page ${pageIndex + 1} is out of range.`);
  }
  const page = await doc.getPage(pageIndex + 1);
  try {
    const base = page.getViewport({ scale: 1 });
    const rendered = await renderPageToCanvas(page, { scale: (width * pixelRatio) / base.width });
    try {
      const blob = await canvasToBlob(rendered.canvas, "image/jpeg", quality);
      return {
        pageIndex,
        url: URL.createObjectURL(blob),
        width: rendered.canvas.width,
        height: rendered.canvas.height,
        pointsWidth: rendered.pointsWidth,
        pointsHeight: rendered.pointsHeight,
      };
    } finally {
      releaseCanvas(rendered.canvas);
    }
  } finally {
    page.cleanup();
  }
}

export interface GenerateThumbnailsOptions extends ThumbnailOptions, LoadPdfJsOptions {
  /** Called as soon as each thumbnail is ready (handy for progressive UIs). */
  onThumbnail?: (thumbnail: PageThumbnail) => void;
  onProgress?: ProgressCallback;
  signal?: AbortSignal;
  /** Limit to these 0-based pages. Defaults to all. */
  pages?: readonly number[];
}

/**
 * Render thumbnails for a document. Returns the thumbnails and the page count.
 * Object URLs are created for every thumbnail - call revokeThumbnails() when finished.
 */
export async function generateThumbnails(
  input: PdfInput,
  options: GenerateThumbnailsOptions = {},
): Promise<{ thumbnails: PageThumbnail[]; pageCount: number }> {
  const doc = await loadPdfJs(input, options);
  const thumbnails: PageThumbnail[] = [];
  try {
    const pages = options.pages ?? Array.from({ length: doc.numPages }, (_, i) => i);
    for (let n = 0; n < pages.length; n++) {
      try {
        throwIfAborted(options.signal);
      } catch (error) {
        revokeThumbnails(thumbnails);
        throw error;
      }
      const thumb = await renderPageThumbnail(doc, pages[n], options);
      thumbnails.push(thumb);
      options.onThumbnail?.(thumb);
      options.onProgress?.(Math.round(((n + 1) / pages.length) * 100), `Page ${n + 1} of ${pages.length}`);
      await yieldToMain();
    }
    return { thumbnails, pageCount: doc.numPages };
  } finally {
    await destroyPdfJs(doc);
  }
}

export function revokeThumbnails(thumbnails: readonly PageThumbnail[]): void {
  revokeObjectUrls(thumbnails.map((t) => t.url));
}

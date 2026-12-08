import {
  decodePDFRawStream,
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFStream,
} from "pdf-lib";
import { createPdf, destroyPdfJs, isPdfLoadError, loadPdfJs, loadPdfLib, PdfLoadError, readPdfBytes } from "./loadPdf";
import { canvasToBlob, createCanvas, releaseCanvas, renderPageToCanvas } from "./preview";
import type { BasePdfOptions, PdfInput } from "./types";
import { bytesToBlob, throwIfAborted, yieldToMain } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Types & presets                                                            */
/* -------------------------------------------------------------------------- */

/** How strongly to compress: presets, or "custom" with explicit slider values. */
export type CompressionLevel = "low" | "recommended" | "high" | "custom";

export type CompressionMethod =
  /** Nothing helped - the original file is returned untouched. */
  | "original"
  /** Lossless structural rewrite (object streams, de-duplication). Text and layout untouched. */
  | "optimized"
  /** Embedded images were downscaled / re-encoded as JPEG. Text stays selectable. */
  | "images"
  /** Every page was rendered with PDF.js and re-embedded as a JPEG. Text is no longer selectable. */
  | "rasterized";

export interface CompressionPreset {
  /** Resolution used when pages are rasterized (PDF points are 72 DPI). */
  rasterDpi: number;
  /** JPEG quality (0-1) for rasterized pages. */
  rasterQuality: number;
  /** Largest allowed side (px) for embedded images; bigger ones are downscaled. */
  imageMaxDimension: number;
  /** JPEG quality (0-1) for recompressed embedded images. */
  imageQuality: number;
}

export const COMPRESSION_PRESETS: Readonly<Record<Exclude<CompressionLevel, "custom">, CompressionPreset>> = {
  low: { rasterDpi: 150, rasterQuality: 0.8, imageMaxDimension: 2400, imageQuality: 0.8 },
  recommended: { rasterDpi: 110, rasterQuality: 0.65, imageMaxDimension: 1600, imageQuality: 0.65 },
  high: { rasterDpi: 72, rasterQuality: 0.5, imageMaxDimension: 1000, imageQuality: 0.5 },
};

/** Clamp user-facing custom settings into a safe preset. */
export function resolveCompressionPreset(
  level: CompressionLevel = "recommended",
  custom?: Partial<CompressionPreset>,
): CompressionPreset {
  const base = level === "custom" ? COMPRESSION_PRESETS.recommended : COMPRESSION_PRESETS[level];
  if (level !== "custom" && !custom) return base;

  const rasterDpi = clampInt(custom?.rasterDpi ?? base.rasterDpi, 36, 300);
  const imageMaxDimension = clampInt(custom?.imageMaxDimension ?? base.imageMaxDimension, 400, 4000);
  const rasterQuality = clampQuality(custom?.rasterQuality ?? base.rasterQuality);
  const imageQuality = clampQuality(custom?.imageQuality ?? base.imageQuality);
  return { rasterDpi, rasterQuality, imageMaxDimension, imageQuality };
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clampQuality(value: number): number {
  if (!Number.isFinite(value)) return 0.65;
  const fraction = value > 1 ? value / 100 : value;
  return Math.min(0.95, Math.max(0.2, Math.round(fraction * 100) / 100));
}

export interface CompressPdfOptions extends BasePdfOptions {
  /** Default "recommended". Use "custom" with `preset` for slider control. */
  level?: CompressionLevel;
  /** Overrides applied on top of the selected level (required fields for "custom"). */
  preset?: Partial<CompressionPreset>;
  /** Password for encrypted PDFs (these can only be compressed by rasterizing). */
  password?: string;
  /**
   * Allow converting pages into images when that is the only way to get a clearly smaller file.
   * This removes selectable text. Default true.
   */
  allowRasterize?: boolean;
  /** Maximum input size in MB. Default 50. */
  maxSizeMB?: number;
}

export interface CompressResult {
  /** The smallest valid output. If nothing was smaller this is the original file. */
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  /** 0-100, rounded to one decimal. 0 whenever the output is not smaller. Never negative. */
  percentReduced: number;
  method: CompressionMethod;
  /** Human-readable explanation, set whenever the result needs context. */
  note?: string;
  pageCount: number;
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Genuinely compress a PDF in the browser.
 *
 * Strategy (the smallest *valid* candidate wins; the original is returned if nothing is smaller):
 *  1. Lossless rewrite with pdf-lib (object streams).
 *  2. Re-encode embedded raster images as downscaled JPEGs (text stays live).
 *  3. If still not clearly smaller and `allowRasterize`: render every page with PDF.js to a canvas
 *     at reduced DPI and re-embed as JPEG (text becomes an image).
 */
export async function compressPdf(input: PdfInput, options: CompressPdfOptions = {}): Promise<CompressResult> {
  const { level = "recommended", password, allowRasterize = true, onProgress, signal, maxSizeMB } = options;
  const preset = resolveCompressionPreset(level, options.preset);
  const original = await readPdfBytes(input, { maxSizeMB });
  const originalSize = original.byteLength;

  onProgress?.(2, "Reading PDF");

  // ---- Load with pdf-lib (fails for encrypted documents) ---------------------------------
  let doc: PDFDocument | null = null;
  let pageCount = 0;
  try {
    doc = await loadPdfLib(original, { maxSizeMB });
    pageCount = doc.getPageCount();
  } catch (error) {
    if (!(isPdfLoadError(error) && error.code === "encrypted")) throw error;
    // Surface "password-required" / "incorrect-password" via pdf.js, or continue with raster-only.
    const probe = await loadPdfJs(original, { password, maxSizeMB: Number.MAX_SAFE_INTEGER });
    pageCount = probe.numPages;
    await destroyPdfJs(probe);
    if (!allowRasterize) {
      throw new PdfLoadError(
        "encrypted",
        "This PDF is password-protected and can only be compressed by converting pages to images.",
        { cause: error },
      );
    }
  }

  interface Candidate {
    bytes: Uint8Array;
    method: CompressionMethod;
  }
  let best: Candidate = { bytes: original, method: "original" };
  const consider = (candidate: Candidate) => {
    if (candidate.bytes.byteLength < best.bytes.byteLength) best = candidate;
  };

  // ---- 1. Lossless rewrite ------------------------------------------------------------------
  if (doc) {
    throwIfAborted(signal);
    onProgress?.(8, "Optimizing structure");
    try {
      const rewritten = await doc.save({ useObjectStreams: true, addDefaultPage: false });
      consider({ bytes: rewritten, method: "optimized" });
    } catch {
      /* A failed lossless rewrite is not fatal; later strategies can still work. */
    }

    // ---- 2. Recompress embedded images (text stays selectable) ----------------------------
    throwIfAborted(signal);
    try {
      const replaced = await recompressEmbeddedImages(doc, preset, signal, (pct) =>
        onProgress?.(10 + Math.round(pct * 0.3), "Recompressing images"),
      );
      if (replaced > 0) {
        const withImages = await doc.save({ useObjectStreams: true, addDefaultPage: false });
        consider({ bytes: withImages, method: "images" });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      /* Image recompression is best-effort. */
    }
  }

  // ---- 3. Rasterize pages (only if clearly worthwhile) -----------------------------------------
  const textPreservingReduction = 1 - best.bytes.byteLength / originalSize;
  const mustRasterize = !doc;
  // Cap rasterization for very large documents to avoid OOM on low-memory devices.
  const MAX_RASTER_PAGES =
    level === "high" ? 80 : level === "low" ? 160 : level === "custom" ? 100 : 120;
  const canRasterizeSafely = pageCount <= MAX_RASTER_PAGES;
  if (allowRasterize && canRasterizeSafely && (mustRasterize || textPreservingReduction < 0.3)) {
    throwIfAborted(signal);
    // Rasterizing destroys selectable text, so it only wins if it is >=15% smaller than the best
    // text-preserving result. For encrypted files there is no alternative, so any gain counts.
    const budget = mustRasterize ? originalSize : Math.floor(best.bytes.byteLength * 0.85);
    const rasterized = await rasterizeToPdf(original, {
      password,
      preset,
      budget,
      signal,
      onProgress: (pct) => onProgress?.(40 + Math.round(pct * 0.55), "Compressing pages"),
    });
    if (rasterized && rasterized.bytes.byteLength < budget) {
      consider({ bytes: rasterized.bytes, method: "rasterized" });
    }
  } else if (allowRasterize && !canRasterizeSafely && textPreservingReduction < 0.05) {
    // Leave a note later if we barely reduced and skipped rasterization for safety.
  }

  onProgress?.(98, "Finishing");
  await yieldToMain();

  // ---- Build the honest result ------------------------------------------------------------------
  const compressedSize = best.bytes.byteLength;
  const reduced = compressedSize < originalSize;
  const percentReduced = reduced ? Math.round((1 - compressedSize / originalSize) * 1000) / 10 : 0;
  const blob = bytesToBlob(reduced ? best.bytes : original, "application/pdf");

  let note: string | undefined;
  if (!reduced) {
    note =
      "This PDF is already well optimized, so it couldn't be made smaller without noticeably hurting quality. " +
      (allowRasterize
        ? canRasterizeSafely
          ? "We kept your original file."
          : `We kept your original file. Page-to-image compression was skipped because this document has ${pageCount} pages (limit ${MAX_RASTER_PAGES} for this level) to protect browser memory.`
        : "We kept your original file. Allowing pages to be converted to images may reduce it further, at the cost of selectable text.");
  } else if (best.method === "rasterized") {
    note =
      "Pages were converted to compressed images to reduce the size, so text is no longer selectable or searchable and links are removed.";
  } else if (best.method === "images") {
    note = "Embedded images were downscaled and recompressed. Text, links and layout are unchanged.";
  } else if (best.method === "optimized") {
    note = "Only a lossless structural optimization was possible, so the savings are modest. Quality is unchanged.";
  }
  if (reduced && percentReduced < 5 && best.method !== "optimized") {
    note = `${note ?? ""} The file was already well compressed, so savings are small.`.trim();
  }

  onProgress?.(100, "Done");
  return {
    blob,
    originalSize,
    compressedSize: reduced ? compressedSize : originalSize,
    percentReduced,
    method: reduced ? best.method : "original",
    note,
    pageCount,
  };
}

/* -------------------------------------------------------------------------- */
/* Strategy 3: rasterize pages with PDF.js                                        */
/* -------------------------------------------------------------------------- */

interface RasterizeOptions {
  password?: string;
  preset: CompressionPreset;
  /** Abort (return null) as soon as the result can no longer be smaller than this many bytes. */
  budget: number;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

async function rasterizeToPdf(
  source: Uint8Array,
  { password, preset, budget, signal, onProgress }: RasterizeOptions,
): Promise<{ bytes: Uint8Array } | null> {
  const pdf = await loadPdfJs(source, { password, maxSizeMB: Number.MAX_SAFE_INTEGER });
  try {
    const out = await createPdf();
    const scale = preset.rasterDpi / 72;
    let imageBytes = 0;

    for (let n = 1; n <= pdf.numPages; n++) {
      throwIfAborted(signal);
      const page = await pdf.getPage(n);
      try {
        const rendered = await renderPageToCanvas(page, { scale });
        let jpeg: Uint8Array;
        try {
          const blob = await canvasToBlob(rendered.canvas, "image/jpeg", preset.rasterQuality);
          jpeg = new Uint8Array(await blob.arrayBuffer());
        } finally {
          releaseCanvas(rendered.canvas);
        }
        imageBytes += jpeg.byteLength;
        // Image data alone already exceeds what we are trying to beat: stop early.
        if (imageBytes > budget) return null;

        const image = await out.embedJpg(jpeg);
        const target = out.addPage([rendered.pointsWidth, rendered.pointsHeight]);
        target.drawImage(image, { x: 0, y: 0, width: rendered.pointsWidth, height: rendered.pointsHeight });
      } finally {
        page.cleanup();
      }
      onProgress?.(Math.round((n / pdf.numPages) * 100));
      await yieldToMain();
    }

    return { bytes: await out.save({ useObjectStreams: true }) };
  } finally {
    await destroyPdfJs(pdf);
  }
}

/* -------------------------------------------------------------------------- */
/* Strategy 2: recompress embedded images in place                                */
/* -------------------------------------------------------------------------- */

const NAME = {
  Subtype: PDFName.of("Subtype"),
  Image: PDFName.of("Image"),
  Filter: PDFName.of("Filter"),
  DCTDecode: PDFName.of("DCTDecode"),
  FlateDecode: PDFName.of("FlateDecode"),
  ColorSpace: PDFName.of("ColorSpace"),
  DeviceRGB: PDFName.of("DeviceRGB"),
  DeviceGray: PDFName.of("DeviceGray"),
  ICCBased: PDFName.of("ICCBased"),
  N: PDFName.of("N"),
  Width: PDFName.of("Width"),
  Height: PDFName.of("Height"),
  BitsPerComponent: PDFName.of("BitsPerComponent"),
  ImageMask: PDFName.of("ImageMask"),
  Mask: PDFName.of("Mask"),
  Decode: PDFName.of("Decode"),
  SMask: PDFName.of("SMask"),
  XObject: PDFName.of("XObject"),
} as const;

/** Images smaller than this are not worth touching. */
const MIN_IMAGE_BYTES = 12 * 1024;
/** Flate images are decoded to RGBA in memory; skip absurdly large ones. */
const MAX_FLATE_PIXELS = 30_000_000;
/** Only replace an image if the new data is at least this much smaller. */
const REQUIRED_IMAGE_GAIN = 0.95;

function numberOf(dict: PDFDict, key: PDFName): number | undefined {
  return dict.lookupMaybe(key, PDFNumber)?.asNumber();
}

function getFilterName(dict: PDFDict): PDFName | undefined {
  const filter = dict.lookup(NAME.Filter);
  if (filter instanceof PDFName) return filter;
  if (filter instanceof PDFArray && filter.size() === 1) {
    const first = filter.lookup(0);
    if (first instanceof PDFName) return first;
  }
  return undefined;
}

/** Returns 1 (gray) or 3 (RGB) for supported colour spaces, otherwise undefined. */
function getComponentCount(dict: PDFDict): 1 | 3 | undefined {
  const cs = dict.lookup(NAME.ColorSpace);
  if (cs === NAME.DeviceRGB) return 3;
  if (cs === NAME.DeviceGray) return 1;
  if (cs instanceof PDFArray && cs.size() >= 2 && cs.lookup(0) === NAME.ICCBased) {
    const profile = cs.lookup(1);
    if (profile instanceof PDFStream) {
      const n = numberOf(profile.dict, NAME.N);
      if (n === 1 || n === 3) return n;
    }
  }
  return undefined;
}

async function recompressEmbeddedImages(
  doc: PDFDocument,
  preset: CompressionPreset,
  signal: AbortSignal | undefined,
  onProgress: (percent: number) => void,
): Promise<number> {
  const { context } = doc;
  const images = context
    .enumerateIndirectObjects()
    .filter(
      (entry): entry is [(typeof entry)[0], PDFRawStream] =>
        entry[1] instanceof PDFRawStream && entry[1].dict.lookup(NAME.Subtype) === NAME.Image,
    );

  let replaced = 0;
  for (let i = 0; i < images.length; i++) {
    throwIfAborted(signal);
    const [ref, stream] = images[i];
    try {
      const result = await recompressImage(stream, preset);
      if (result) {
        context.assign(ref, result);
        replaced++;
      }
    } catch {
      /* Leave this image as-is. */
    }
    onProgress(((i + 1) / images.length) * 100);
    if (i % 4 === 3) await yieldToMain();
  }
  return replaced;
}

async function recompressImage(stream: PDFRawStream, preset: CompressionPreset): Promise<PDFRawStream | null> {
  const dict = stream.dict;
  const originalBytes = stream.getContentsSize();
  if (originalBytes < MIN_IMAGE_BYTES) return null;

  // Unsupported / risky variants: stencil masks, colour-key masks, inverted decode arrays.
  const imageMask = dict.lookup(NAME.ImageMask);
  if (imageMask instanceof PDFBool && imageMask.asBoolean()) return null;
  if (dict.has(NAME.Mask) || dict.has(NAME.Decode)) return null;

  const width = numberOf(dict, NAME.Width);
  const height = numberOf(dict, NAME.Height);
  if (!width || !height) return null;

  const filter = getFilterName(dict);
  const components = getComponentCount(dict);
  if (!components) return null;

  const longest = Math.max(width, height);
  const factor = Math.min(1, preset.imageMaxDimension / longest);
  const newWidth = Math.max(1, Math.round(width * factor));
  const newHeight = Math.max(1, Math.round(height * factor));

  let canvas: ReturnType<typeof createCanvas> | null = null;
  try {
    if (filter === NAME.DCTDecode) {
      const jpeg = new Blob([stream.getContents() as BlobPart], { type: "image/jpeg" });
      const bitmap = await createImageBitmap(jpeg, {
        imageOrientation: "none",
        ...(factor < 1 ? { resizeWidth: newWidth, resizeHeight: newHeight, resizeQuality: "high" as const } : {}),
      });
      canvas = createCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d", { alpha: false }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
      if (!ctx) return null;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
    } else if (filter === NAME.FlateDecode) {
      const bits = numberOf(dict, NAME.BitsPerComponent);
      if (bits !== 8 || width * height > MAX_FLATE_PIXELS) return null;
      const raw = decodePDFRawStream(stream).decode();
      if (raw.length < width * height * components) return null;

      const rgba = new Uint8ClampedArray(width * height * 4);
      if (components === 3) {
        for (let p = 0, s = 0, d = 0; p < width * height; p++, s += 3, d += 4) {
          rgba[d] = raw[s];
          rgba[d + 1] = raw[s + 1];
          rgba[d + 2] = raw[s + 2];
          rgba[d + 3] = 255;
        }
      } else {
        for (let p = 0, d = 0; p < width * height; p++, d += 4) {
          const v = raw[p];
          rgba[d] = v;
          rgba[d + 1] = v;
          rgba[d + 2] = v;
          rgba[d + 3] = 255;
        }
      }
      const full = createCanvas(width, height);
      const fullCtx = full.getContext("2d", { alpha: false }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
      if (!fullCtx) return null;
      fullCtx.putImageData(new ImageData(rgba, width, height), 0, 0);
      if (factor < 1) {
        canvas = createCanvas(newWidth, newHeight);
        const ctx = canvas.getContext("2d", { alpha: false }) as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
        if (!ctx) return null;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(full as CanvasImageSource, 0, 0, newWidth, newHeight);
        releaseCanvas(full);
      } else {
        canvas = full;
      }
    } else {
      return null;
    }

    const blob = await canvasToBlob(canvas, "image/jpeg", preset.imageQuality);
    if (blob.size >= originalBytes * REQUIRED_IMAGE_GAIN) return null;
    const jpegBytes = new Uint8Array(await blob.arrayBuffer());

    const newDict = dict.context.obj({
      Type: NAME.XObject,
      Subtype: NAME.Image,
      Width: canvas.width,
      Height: canvas.height,
      ColorSpace: NAME.DeviceRGB,
      BitsPerComponent: 8,
      Filter: NAME.DCTDecode,
    });
    // Keep soft masks (transparency) - they carry their own dimensions.
    const smask = dict.get(NAME.SMask);
    if (smask) newDict.set(NAME.SMask, smask);
    return PDFRawStream.of(newDict, jpegBytes);
  } finally {
    if (canvas) releaseCanvas(canvas);
  }
}

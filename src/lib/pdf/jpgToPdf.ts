import type { PDFImage } from "pdf-lib";
import { createPdf, readBytes, savePdf } from "./loadPdf";
import { canvasToBlob, createCanvas, releaseCanvas } from "./preview";
import type { BasePdfOptions, PdfResult } from "./types";
import { throwIfAborted, yieldToMain } from "@/lib/utils";

export type ImagePageSize = "a4" | "a3" | "letter" | "custom" | "fit";
export type ImageOrientation = "portrait" | "landscape" | "auto";
/**
 * How the image is placed in the printable area (always uniform scale — no stretching).
 * - fit / contain: entire image visible (letterboxing allowed)
 * - fill / cover: page filled (edges may be cropped)
 * - shrink: like fit, but never enlarge above natural 96 DPI size
 */
export type ImageFitMode = "fit" | "fill" | "contain" | "cover" | "shrink";
export type LengthUnit = "mm" | "in" | "pt";
export type ImageOrder = "as-is" | "name-asc" | "name-desc" | "date-asc" | "date-desc" | "size-asc" | "size-desc";

/** ISO / US page sizes in PDF points (1 pt = 1/72 in). */
export const PAGE_SIZES_PT = {
  a4: { width: 595.28, height: 841.89 },
  a3: { width: 841.89, height: 1190.55 },
  letter: { width: 612, height: 792 },
} as const;

export const MARGIN_PRESETS_MM = { none: 0, small: 10, medium: 20, large: 30 } as const;

export interface JpgToPdfOptions extends BasePdfOptions {
  /** "fit" makes each page exactly match its image (plus margins). Default "a4". */
  pageSize?: ImagePageSize;
  /** Required when pageSize is "custom". */
  customSize?: { width: number; height: number; unit?: LengthUnit };
  /** Default "auto": each page follows its image's shape. */
  orientation?: ImageOrientation;
  /** Page margin on every side. Default 0. */
  margin?: number;
  /** Unit of `margin`. Default "mm". */
  marginUnit?: LengthUnit;
  /** Image placement. Default "fit" (entire image, no distortion). */
  fit?: ImageFitMode;
  /** Applied to `files` before conversion. Default "as-is". */
  order?: ImageOrder;
  /** JPEG quality (0.1–1) for images that must be re-encoded. Default 0.92. */
  jpegQuality?: number;
  /** Max size of each image in MB. Default 50. */
  maxSizeMB?: number;
}

export const toPoints = (value: number, unit: LengthUnit): number =>
  unit === "mm" ? (value * 72) / 25.4 : unit === "in" ? value * 72 : value;

export function normalizeFitMode(fit: ImageFitMode | undefined): "contain" | "cover" | "shrink" {
  if (fit === "fill" || fit === "cover") return "cover";
  if (fit === "shrink") return "shrink";
  return "contain";
}

/* -------------------------------------------------------------------------- */
/* Ordering                                                                   */
/* -------------------------------------------------------------------------- */

/** Sort files (natural order for names, so "img2" < "img10"). Returns a new array. */
export function sortImageFiles<T extends File>(files: readonly T[], order: ImageOrder): T[] {
  const list = files.slice();
  if (order === "as-is") return list;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const compare: Record<Exclude<ImageOrder, "as-is">, (a: T, b: T) => number> = {
    "name-asc": (a, b) => collator.compare(a.name, b.name),
    "name-desc": (a, b) => collator.compare(b.name, a.name),
    "date-asc": (a, b) => a.lastModified - b.lastModified,
    "date-desc": (a, b) => b.lastModified - a.lastModified,
    "size-asc": (a, b) => a.size - b.size,
    "size-desc": (a, b) => b.size - a.size,
  };
  return list.sort(compare[order]);
}

/* -------------------------------------------------------------------------- */
/* Layout (pure — used by conversion + tests)                                 */
/* -------------------------------------------------------------------------- */

export interface PageBox {
  pageWidth: number;
  pageHeight: number;
}

export interface DrawBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Uniform scale applied to natural image size in points. */
  scale: number;
}

/**
 * Resolve page dimensions for one image.
 * Natural size is image pixels at 96 DPI expressed in PDF points (px * 0.75).
 */
export function resolvePageSize(options: {
  pageSize: ImagePageSize;
  orientation: ImageOrientation;
  customSize?: { width: number; height: number; unit?: LengthUnit };
  marginPt: number;
  imageWidthPx: number;
  imageHeightPx: number;
}): PageBox {
  const { pageSize, orientation, customSize, marginPt, imageWidthPx, imageHeightPx } = options;
  const naturalW = imageWidthPx * 0.75;
  const naturalH = imageHeightPx * 0.75;

  let basePage: { width: number; height: number } | null = null;
  if (pageSize === "a4" || pageSize === "a3" || pageSize === "letter") {
    basePage = PAGE_SIZES_PT[pageSize];
  } else if (pageSize === "custom") {
    if (!customSize || !(customSize.width > 0) || !(customSize.height > 0)) {
      throw new Error("Enter a valid custom page width and height.");
    }
    basePage = {
      width: toPoints(customSize.width, customSize.unit ?? "mm"),
      height: toPoints(customSize.height, customSize.unit ?? "mm"),
    };
  }

  if (pageSize === "fit" || !basePage) {
    const longest = Math.max(naturalW, naturalH);
    const k = longest > 1440 ? 1440 / longest : 1;
    return {
      pageWidth: naturalW * k + marginPt * 2,
      pageHeight: naturalH * k + marginPt * 2,
    };
  }

  const short = Math.min(basePage.width, basePage.height);
  const long = Math.max(basePage.width, basePage.height);
  const landscape =
    orientation === "landscape" || (orientation === "auto" && imageWidthPx > imageHeightPx);
  return {
    pageWidth: landscape ? long : short,
    pageHeight: landscape ? short : long,
  };
}

/**
 * Place an image in the printable area with uniform scaling (never stretches).
 * Cover/fill may extend past the page edges (viewers clip to the media box).
 */
export function computeDrawBox(options: {
  pageWidth: number;
  pageHeight: number;
  marginPt: number;
  imageWidthPx: number;
  imageHeightPx: number;
  fit: ImageFitMode;
}): DrawBox {
  const naturalW = options.imageWidthPx * 0.75;
  const naturalH = options.imageHeightPx * 0.75;
  const areaW = Math.max(1, options.pageWidth - options.marginPt * 2);
  const areaH = Math.max(1, options.pageHeight - options.marginPt * 2);
  const mode = normalizeFitMode(options.fit);

  let scale =
    mode === "cover"
      ? Math.max(areaW / naturalW, areaH / naturalH)
      : Math.min(areaW / naturalW, areaH / naturalH);
  if (mode === "shrink") scale = Math.min(1, scale);

  const width = naturalW * scale;
  const height = naturalH * scale;
  return {
    x: (options.pageWidth - width) / 2,
    y: (options.pageHeight - height) / 2,
    width,
    height,
    scale,
  };
}

/* -------------------------------------------------------------------------- */
/* Image preparation                                                          */
/* -------------------------------------------------------------------------- */

type ImageKind = "jpg" | "png" | "other";

function sniff(bytes: Uint8Array): ImageKind {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "png";
  }
  return "other";
}

/** Read the EXIF orientation tag (1–8) from a JPEG. Returns 1 when absent. */
function readJpegOrientation(b: Uint8Array): number {
  let offset = 2;
  while (offset + 4 < b.length && b[offset] === 0xff) {
    const marker = b[offset + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const length = (b[offset + 2] << 8) | b[offset + 3];
    const isExif =
      marker === 0xe1 &&
      b[offset + 4] === 0x45 &&
      b[offset + 5] === 0x78 &&
      b[offset + 6] === 0x69 &&
      b[offset + 7] === 0x66;
    if (isExif) {
      const tiff = offset + 10;
      const little = b[tiff] === 0x49;
      const u16 = (p: number) => (little ? b[p] | (b[p + 1] << 8) : (b[p] << 8) | b[p + 1]);
      const u32 = (p: number) =>
        little ? (u16(p) | (u16(p + 2) << 16)) >>> 0 : ((u16(p) << 16) | u16(p + 2)) >>> 0;
      const ifd = tiff + u32(tiff + 4);
      if (ifd + 2 > b.length) return 1;
      const entries = u16(ifd);
      for (let i = 0; i < entries; i++) {
        const entry = ifd + 2 + i * 12;
        if (entry + 12 > b.length) break;
        if (u16(entry) === 0x0112) {
          const value = u16(entry + 8);
          return value >= 1 && value <= 8 ? value : 1;
        }
      }
      return 1;
    }
    offset += 2 + length;
  }
  return 1;
}

async function reencode(blob: Blob, type: "image/jpeg" | "image/png", quality: number): Promise<Uint8Array> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new Error("This image could not be decoded. It may be corrupted or in an unsupported format.");
  }
  const canvas = createCanvas(bitmap.width, bitmap.height);
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create a drawing surface in this browser.");
    if (type === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    const out = await canvasToBlob(canvas, type, quality);
    return new Uint8Array(await out.arrayBuffer());
  } finally {
    bitmap.close();
    releaseCanvas(canvas);
  }
}

async function embedImage(
  doc: Awaited<ReturnType<typeof createPdf>>,
  file: File,
  quality: number,
): Promise<PDFImage> {
  const bytes = await readBytes(file);
  const kind = sniff(bytes);
  const typeHint = file.type.toLowerCase();

  try {
    if (kind === "jpg") {
      if (readJpegOrientation(bytes) === 1) return await doc.embedJpg(bytes);
      return await doc.embedJpg(await reencode(file, "image/jpeg", quality));
    }
    if (kind === "png") return await doc.embedPng(bytes);
  } catch {
    // fall through to canvas re-encoding
  }

  const keepAlpha = kind === "png" || typeHint === "image/gif";
  try {
    const encoded = await reencode(file, keepAlpha ? "image/png" : "image/jpeg", quality);
    return keepAlpha ? await doc.embedPng(encoded) : await doc.embedJpg(encoded);
  } catch (error) {
    throw new Error(
      `"${file.name}" could not be converted: ${error instanceof Error ? error.message : "unsupported image."}`,
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Conversion                                                                 */
/* -------------------------------------------------------------------------- */

/** Convert images to a PDF, one image per page, preserving aspect ratio (no stretching). */
export async function jpgToPdf(files: readonly File[], options: JpgToPdfOptions = {}): Promise<PdfResult> {
  const {
    pageSize = "a4",
    orientation = "auto",
    fit = "fit",
    margin = 0,
    marginUnit = "mm",
    order = "as-is",
    onProgress,
    signal,
  } = options;
  const quality = Math.min(1, Math.max(0.1, options.jpegQuality ?? 0.92));
  const maxBytes = (options.maxSizeMB ?? 50) * 1024 * 1024;

  if (files.length === 0) throw new Error("Select at least one image.");
  for (const file of files) {
    if (file.size === 0) throw new Error(`"${file.name}" is empty.`);
    if (file.size > maxBytes) throw new Error(`"${file.name}" is larger than ${options.maxSizeMB ?? 50} MB.`);
  }
  if (pageSize === "custom") {
    const c = options.customSize;
    if (!c || !(c.width > 0) || !(c.height > 0)) throw new Error("Enter a valid custom page width and height.");
  }

  const marginPt = Math.max(0, toPoints(margin, marginUnit));
  const ordered = sortImageFiles(files, order);
  const doc = await createPdf();

  for (let i = 0; i < ordered.length; i++) {
    throwIfAborted(signal);
    onProgress?.(Math.round((i / ordered.length) * 95), `Adding image ${i + 1} of ${ordered.length}`);
    const image = await embedImage(doc, ordered[i], quality);

    const { pageWidth, pageHeight } = resolvePageSize({
      pageSize,
      orientation,
      customSize: options.customSize,
      marginPt,
      imageWidthPx: image.width,
      imageHeightPx: image.height,
    });

    const draw = computeDrawBox({
      pageWidth,
      pageHeight,
      marginPt,
      imageWidthPx: image.width,
      imageHeightPx: image.height,
      fit,
    });

    const page = doc.addPage([pageWidth, pageHeight]);
    page.drawImage(image, {
      x: draw.x,
      y: draw.y,
      width: draw.width,
      height: draw.height,
    });
    await yieldToMain();
  }

  onProgress?.(97, "Saving PDF");
  const blob = await savePdf(doc);
  onProgress?.(100, "Done");
  return { blob, pageCount: ordered.length };
}

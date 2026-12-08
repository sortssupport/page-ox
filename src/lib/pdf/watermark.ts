import { degrees, rgb, StandardFonts, type PDFDocument, type PDFImage, type PDFPage } from "pdf-lib";
import { loadPdfLib, readBytes, resolvePageSelection, savePdf } from "./loadPdf";
import { canvasToBlob, createCanvas } from "./preview";
import type { PageSelection, PdfInput, PdfResult } from "./types";

export type WatermarkPosition =
  | "center"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-center"
  | "top-right"
  | "middle-left"
  | "middle-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  /** Repeat across the whole page. */
  | "tile"
  /** Alias for a classic 45° tiled / centered diagonal look (position still applies). */
  | "diagonal";

export type WatermarkFont = "helvetica" | "times" | "courier";

/** Normalize shorthand positions (top/left/…) and the diagonal alias. */
export function normalizeWatermarkPosition(position: WatermarkPosition | undefined): WatermarkPosition {
  switch (position) {
    case "top":
      return "top-center";
    case "bottom":
      return "bottom-center";
    case "left":
      return "middle-left";
    case "right":
      return "middle-right";
    case "diagonal":
      return "center";
    default:
      return position ?? "center";
  }
}

/** Clamp opacity percent (0–100) or fraction (0–1) to 0–1. */
export function normalizeWatermarkOpacity(opacity: number | undefined, fallback = 0.3): number {
  if (!Number.isFinite(opacity as number)) return fallback;
  const value = opacity as number;
  const fraction = value > 1 ? value / 100 : value;
  return clamp(fraction, 0, 1);
}

interface WatermarkCommon {
  /** 0 (invisible) - 1 (opaque). Default 0.3. */
  opacity?: number;
  /** Default "center". */
  position?: WatermarkPosition;
  /** Counter-clockwise degrees, as seen on the displayed page. Default 0. Use 45 for a classic diagonal. */
  rotation?: number;
  /** Distance (PDF points) from page edges for non-centered positions. Default 36. */
  margin?: number;
  /** Space between repeats when position is "tile", as a fraction of the watermark size. Default 0.6. */
  tileGap?: number;
  /** Pages to watermark (0-based indexes or a range string). Default: all pages. */
  pages?: PageSelection;
}

export interface TextWatermarkOptions extends WatermarkCommon {
  type: "text";
  text: string;
  /** Font size in points. Default 48. */
  fontSize?: number;
  /** Hex colour like "#ff0000". Default "#888888". */
  color?: string;
  font?: WatermarkFont;
  bold?: boolean;
  italic?: boolean;
}

export interface ImageWatermarkOptions extends WatermarkCommon {
  type: "image";
  /** PNG or JPEG (other browser-decodable formats are converted to PNG). */
  image: Blob | Uint8Array | ArrayBuffer;
  /** Image width as a fraction of the page width (0.05 - 1). Default 0.4. */
  scale?: number;
}

export type WatermarkOptions = TextWatermarkOptions | ImageWatermarkOptions;

/** Add a text or image watermark. */
export async function addWatermark(input: PdfInput, options: WatermarkOptions): Promise<PdfResult> {
  const doc = await loadPdfLib(input);
  const pageCount = doc.getPageCount();
  const targets = options.pages === undefined ? doc.getPageIndices() : resolvePageSelection(options.pages, pageCount);
  if (targets.length === 0) throw new Error("Select at least one page to watermark.");

  const opacity = normalizeWatermarkOpacity(options.opacity);
  let position = normalizeWatermarkPosition(options.position);
  let rotation = options.rotation ?? 0;
  // Classic diagonal: center + 45° when caller picks the diagonal preset without a custom angle.
  if (options.position === "diagonal" && (options.rotation === undefined || options.rotation === 0)) {
    rotation = 45;
    position = "center";
  }
  const margin = Math.max(0, options.margin ?? 36);
  const tileGap = Math.max(0, options.tileGap ?? 0.6);

  const mark = await prepareMark(doc, options);

  for (const index of targets) {
    const page = doc.getPage(index);
    for (const spot of layoutMarks(page, mark.width, mark.height, rotation, position, margin, tileGap)) {
      mark.draw(page, spot.x, spot.y, spot.angle, opacity);
    }
  }

  // Original page content is preserved — watermark is drawn on top via pdf-lib.
  return { blob: await savePdf(doc), pageCount };
}

/* -------------------------------------------------------------------------- */
/* Mark preparation                                                           */
/* -------------------------------------------------------------------------- */

interface Mark {
  /** Unrotated size in PDF points. */
  width: number;
  height: number;
  /** Draw with the bottom-left corner at (x, y) in unrotated page space, rotated CCW by `angle`. */
  draw(page: PDFPage, x: number, y: number, angle: number, opacity: number): void;
}

async function prepareMark(doc: PDFDocument, options: WatermarkOptions): Promise<Mark> {
  if (options.type === "image") return prepareImageMark(doc, options);

  const text = options.text.replace(/\s*[\r\n]+\s*/g, " ").trim();
  if (!text) throw new Error("Enter the watermark text.");
  const fontSize = clamp(options.fontSize ?? 48, 4, 400);
  const color = parseHexColor(options.color ?? "#888888");

  const font = await doc.embedFont(pickStandardFont(options.font, options.bold, options.italic));
  const supported = new Set(font.getCharacterSet());
  const encodable = Array.from(text).every((ch) => supported.has(ch.codePointAt(0)!));

  if (encodable) {
    const width = font.widthOfTextAtSize(text, fontSize);
    const height = font.heightAtSize(fontSize, { descender: false });
    return {
      width,
      height,
      draw: (page, x, y, angle, opacity) =>
        page.drawText(text, { x, y, size: fontSize, font, color, opacity, rotate: degrees(angle) }),
    };
  }

  // Text uses characters outside the standard PDF fonts (e.g. Cyrillic, CJK, emoji):
  // render it with the browser's fonts and embed as a transparent PNG.
  const png = await renderTextToPng(text, fontSize, options.color ?? "#888888", !!options.bold, !!options.italic);
  const image = await doc.embedPng(png.bytes);
  return imageMark(image, png.width, png.height);
}

async function prepareImageMark(doc: PDFDocument, options: ImageWatermarkOptions): Promise<Mark> {
  const raw =
    options.image instanceof Blob ? await readBytes(options.image) : new Uint8Array(options.image as ArrayBuffer | Uint8Array);
  const kind = sniffImage(raw);
  let image: PDFImage;
  if (kind === "jpg") image = await doc.embedJpg(raw);
  else if (kind === "png") image = await doc.embedPng(raw);
  else image = await doc.embedPng(await convertToPng(raw));

  // Size relative to the first page's visible width
  const first = doc.getPage(0);
  const reference = visibleSize(first).width;
  const width = reference * clamp(options.scale ?? 0.4, 0.05, 1);
  const height = (width * image.height) / image.width;
  return imageMark(image, width, height);
}

function imageMark(image: PDFImage, width: number, height: number): Mark {
  return {
    width,
    height,
    draw: (page, x, y, angle, opacity) =>
      page.drawImage(image, { x, y, width, height, opacity, rotate: degrees(angle) }),
  };
}

/* -------------------------------------------------------------------------- */
/* Placement (handles pages that carry a /Rotate entry)                         */
/* -------------------------------------------------------------------------- */

interface Spot {
  x: number;
  y: number;
  angle: number;
}

function visibleSize(page: PDFPage): { width: number; height: number } {
  const { width, height } = page.getSize();
  const r = page.getRotation().angle % 180 === 90;
  return r ? { width: height, height: width } : { width, height };
}

/** Exported for unit tests — places watermark spots in visible page space. */
export function layoutMarks(
  page: PDFPage,
  w: number,
  h: number,
  rotation: number,
  position: WatermarkPosition,
  margin: number,
  tileGap: number,
): Spot[] {
  position = normalizeWatermarkPosition(position);
  const { width: vw, height: vh } = visibleSize(page);
  const pageRotation = ((page.getRotation().angle % 360) + 360) % 360;
  const box = page.getMediaBox();

  const theta = (rotation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  // Bounding box of the rotated watermark.
  const bw = Math.abs(w * cos) + Math.abs(h * sin);
  const bh = Math.abs(w * sin) + Math.abs(h * cos);

  const centers: { cx: number; cy: number }[] = [];
  if (position === "tile") {
    const stepX = bw + Math.max(w, h) * tileGap;
    const stepY = bh + Math.max(w, h) * tileGap;
    const cols = Math.ceil(vw / stepX / 2) + 1;
    const rows = Math.ceil(vh / stepY / 2) + 1;
    for (let row = -rows; row <= rows; row++) {
      const stagger = Math.abs(row) % 2 === 1 ? stepX / 2 : 0;
      for (let col = -cols; col <= cols; col++) {
        const cx = vw / 2 + col * stepX + stagger;
        const cy = vh / 2 + row * stepY;
        // Keep marks that overlap the page.
        if (cx + bw / 2 > 0 && cx - bw / 2 < vw && cy + bh / 2 > 0 && cy - bh / 2 < vh) centers.push({ cx, cy });
      }
    }
  } else if (position === "center") {
    centers.push({ cx: vw / 2, cy: vh / 2 });
  } else {
    const parts = String(position).split("-");
    const vertical = parts[0] ?? "middle";
    const horizontal = parts[1] ?? "center";
    const cx = horizontal === "left" ? margin + bw / 2 : horizontal === "right" ? vw - margin - bw / 2 : vw / 2;
    const cy = vertical === "top" ? vh - margin - bh / 2 : vertical === "bottom" ? margin + bh / 2 : vh / 2;
    centers.push({ cx, cy });
  }

  const angle = rotation + pageRotation;
  const a = (angle * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const { width: pw, height: ph } = page.getSize();

  return centers.slice(0, 500).map(({ cx, cy }) => {
    // Visible-frame centre -> unrotated user space.
    let ux: number;
    let uy: number;
    switch (pageRotation) {
      case 90:
        ux = pw - cy;
        uy = cx;
        break;
      case 180:
        ux = pw - cx;
        uy = ph - cy;
        break;
      case 270:
        ux = cy;
        uy = ph - cx;
        break;
      default:
        ux = cx;
        uy = cy;
    }
    return {
      x: box.x + ux - ((w / 2) * ca - (h / 2) * sa),
      y: box.y + uy - ((w / 2) * sa + (h / 2) * ca),
      angle,
    };
  });
}

function splitPosition(
  position: Exclude<WatermarkPosition, "tile" | "center" | "top" | "bottom" | "left" | "right" | "diagonal">,
): [string, string] {
  const [v, h] = position.split("-");
  return [v, h];
}

/** Pure helper for tests: center of a mark on an unrotated page of known size. */
export function watermarkCenterOnPage(
  pageWidth: number,
  pageHeight: number,
  markWidth: number,
  markHeight: number,
  rotationDeg: number,
  position: WatermarkPosition,
  margin = 36,
): { cx: number; cy: number } {
  const positionN = normalizeWatermarkPosition(position);
  const theta = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const bw = Math.abs(markWidth * cos) + Math.abs(markHeight * sin);
  const bh = Math.abs(markWidth * sin) + Math.abs(markHeight * cos);
  if (positionN === "center" || positionN === "tile") return { cx: pageWidth / 2, cy: pageHeight / 2 };
  const [vertical, horizontal] = splitPosition(
    positionN as Exclude<WatermarkPosition, "tile" | "center" | "top" | "bottom" | "left" | "right" | "diagonal">,
  );
  const cx = horizontal === "left" ? margin + bw / 2 : horizontal === "right" ? pageWidth - margin - bw / 2 : pageWidth / 2;
  const cy = vertical === "top" ? pageHeight - margin - bh / 2 : vertical === "bottom" ? margin + bh / 2 : pageHeight / 2;
  return { cx, cy };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function parseHexColor(hex: string) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`"${hex}" is not a valid colour. Use a hex value like #ff0000.`);
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
}

function pickStandardFont(font: WatermarkFont = "helvetica", bold = false, italic = false): StandardFonts {
  const F = StandardFonts;
  switch (font) {
    case "times":
      return bold && italic ? F.TimesRomanBoldItalic : bold ? F.TimesRomanBold : italic ? F.TimesRomanItalic : F.TimesRoman;
    case "courier":
      return bold && italic ? F.CourierBoldOblique : bold ? F.CourierBold : italic ? F.CourierOblique : F.Courier;
    default:
      return bold && italic ? F.HelveticaBoldOblique : bold ? F.HelveticaBold : italic ? F.HelveticaOblique : F.Helvetica;
  }
}

function sniffImage(bytes: Uint8Array): "jpg" | "png" | "other" {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  return "other";
}

async function convertToPng(bytes: Uint8Array): Promise<Uint8Array> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  } catch {
    throw new Error("The watermark image could not be read. Use a PNG or JPG file.");
  }
  const canvas = createCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Uint8Array(await (await canvasToBlob(canvas, "image/png")).arrayBuffer());
}

async function renderTextToPng(
  text: string,
  fontSize: number,
  color: string,
  bold: boolean,
  italic: boolean,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const supersample = 3;
  const px = fontSize * supersample;
  const family = `${italic ? "italic " : ""}${bold ? "bold " : ""}${px}px system-ui, "Segoe UI", Arial, "Noto Sans", sans-serif`;
  const probe = createCanvas(8, 8).getContext("2d")!;
  probe.font = family;
  const metrics = probe.measureText(text);
  const pad = Math.ceil(px * 0.15);
  const w = Math.ceil(metrics.width) + pad * 2;
  const h = Math.ceil(px * 1.3) + pad * 2;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d")!;
  ctx.font = family;
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, pad, h / 2);
  const blob = await canvasToBlob(canvas, "image/png");
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: w / supersample, height: h / supersample };
}

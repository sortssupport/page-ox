import type { Paragraph as DocxParagraph, TextRun as DocxTextRun } from "docx";
import type { PDFPageProxy } from "pdfjs-dist";
import { destroyPdfJs, getPdfJs, loadPdfJs } from "./loadPdf";
import { canvasToBlob, releaseCanvas, renderPageToCanvas } from "./preview";
import type { BasePdfOptions, PdfInput } from "./types";
import { throwIfAborted, yieldToMain } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export interface PdfToWordOptions extends BasePdfOptions {
  /** Password for encrypted PDFs. */
  password?: string;
  maxSizeMB?: number;
  /**
   * Run OCR (Tesseract.js) on pages with no selectable text.
   * Slower and less accurate than native text — useful for scans.
   */
  ocr?: boolean;
  /** Tesseract language code(s). Default "eng". */
  ocrLanguage?: string;
  /** Extract and embed raster images when pdf.js can decode them. Default true. */
  extractImages?: boolean;
}

export interface PdfToWordResult {
  /** Genuine .docx (OOXML) blob from the `docx` Packer — not a renamed .txt. */
  blob: Blob;
  pageCount: number;
  /** Pages that contained selectable text and/or successful OCR. */
  textPageCount: number;
  /** 1-based numbers of pages without usable text after conversion. */
  emptyPages: number[];
  /** Number of embedded images written into the DOCX. */
  imageCount: number;
  /** Pages that used OCR. */
  ocrPages: number[];
  warnings: string[];
  note: string;
}

export const PDF_TO_WORD_NOTE =
  "Text is extracted with PDF.js and rebuilt as an editable DOCX (paragraphs, headings, lists, basic bold/italic). " +
  "Embedded images are included when they can be decoded. " +
  "Complex tables, multi-column layouts, forms and exact positioning are not perfectly preserved. " +
  "Scanned (image-only) pages need OCR — enable OCR in the tool, or run a dedicated OCR app first.";

export const PDF_TO_WORD_LIMITATIONS = [
  "Complex tables, multi-column pages and floating layouts may not match the PDF.",
  "Scanned PDFs have no selectable text until OCR runs.",
  "Some vector drawings and obscure image encodings cannot be extracted.",
  "Encrypted PDFs require the correct password; corrupted files are rejected.",
] as const;

/** True when bytes are a ZIP-based OOXML package (real .docx), not plain text. */
export function isDocxBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07);
}

/** Extract text (and images) with pdf.js and rebuild a genuine editable DOCX. */
export async function pdfToWord(input: PdfInput, options: PdfToWordOptions = {}): Promise<PdfToWordResult> {
  const { onProgress, signal, ocr = false, ocrLanguage = "eng", extractImages = true } = options;
  const pdfjs = await getPdfJs();
  const doc = await loadPdfJs(input, { password: options.password, maxSizeMB: options.maxSizeMB });

  let ocrWorker: Awaited<ReturnType<typeof createOcrWorker>> | null = null;

  try {
    const pages: ExtractedPage[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      throwIfAborted(signal);
      onProgress?.(Math.round((n / doc.numPages) * 55), `Reading page ${n} of ${doc.numPages}`);
      const page = await doc.getPage(n);
      try {
        const extracted = await extractPage(page, pdfjs.Util.transform, pdfjs.OPS, extractImages);
        if (extracted.lines.length === 0 && ocr) {
          onProgress?.(Math.round((n / doc.numPages) * 55), `Running OCR on page ${n}…`);
          if (!ocrWorker) ocrWorker = await createOcrWorker(ocrLanguage);
          const ocrLines = await ocrPage(page, ocrWorker);
          if (ocrLines.length > 0) {
            extracted.lines = ocrLines;
            extracted.usedOcr = true;
            extracted.minX = Math.min(...ocrLines.map((l) => l.x));
            extracted.maxX = Math.max(...ocrLines.map((l) => l.xEnd));
            extracted.marginLeft = Math.min(120, Math.max(18, extracted.minX));
            extracted.marginRight = Math.min(120, Math.max(18, extracted.width - extracted.maxX));
          }
        }
        pages.push(extracted);
      } finally {
        page.cleanup();
      }
      await yieldToMain();
    }

    const emptyPages = pages.flatMap((p, i) => (p.lines.length === 0 && p.images.length === 0 ? [i + 1] : []));
    const textPageCount = pages.filter((p) => p.lines.length > 0).length;
    const imageCount = pages.reduce((sum, p) => sum + p.images.length, 0);
    const ocrPages = pages.flatMap((p, i) => (p.usedOcr ? [i + 1] : []));

    if (textPageCount === 0 && imageCount === 0) {
      throw new Error(
        ocr
          ? "No text or extractable images were found, even after OCR. The file may be blank, corrupted, or an unsupported scan."
          : "No selectable text was found in this PDF. It is probably a scanned document — enable OCR, or run a dedicated OCR tool first.",
      );
    }

    onProgress?.(70, "Building Word document");
    const docx = await import("docx");
    const bodySize = estimateBodySize(pages) || 11;
    const children: DocxParagraph[][] = pages.map((p) => buildPageParagraphs(p, bodySize, docx));

    const word = new docx.Document({
      creator: "Page Xo",
      title: "Converted from PDF",
      description: "Created with Page Xo — genuine OOXML DOCX",
      numbering: {
        config: [
          {
            reference: "bullets",
            levels: [
              {
                level: 0,
                format: docx.LevelFormat.BULLET,
                text: "\u2022",
                alignment: docx.AlignmentType.LEFT,
                style: { paragraph: { indent: { left: 720, hanging: 360 } } },
              },
            ],
          },
        ],
      },
      sections: pages.map((page, i) => {
        const landscape = page.width > page.height;
        const [w, h] = [Math.round(page.width * 20), Math.round(page.height * 20)];
        const paras = children[i];
        return {
          properties: {
            page: {
              size: {
                width: landscape ? Math.max(w, h) : Math.min(w, h),
                height: landscape ? Math.min(w, h) : Math.max(w, h),
                orientation: landscape ? docx.PageOrientation.LANDSCAPE : docx.PageOrientation.PORTRAIT,
              },
              margin: {
                top: 1080,
                bottom: 1080,
                left: Math.round(page.marginLeft * 20),
                right: Math.round(page.marginRight * 20),
              },
            },
          },
          children: paras.length > 0 ? paras : [new docx.Paragraph({ children: [new docx.TextRun("")] })],
        };
      }),
    });

    onProgress?.(90, "Packaging DOCX");
    const blob = await docx.Packer.toBlob(word);

    // Sanity: Packer must produce a real OOXML ZIP, never plain text.
    const header = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    if (!isDocxBytes(header)) {
      throw new Error("DOCX packaging failed — the output was not a valid Office Open XML file.");
    }

    onProgress?.(100, "Done");

    const warnings: string[] = [];
    if (emptyPages.length > 0) {
      warnings.push(
        `${emptyPages.length} page${emptyPages.length === 1 ? "" : "s"} (${summarizePages(emptyPages)}) had no usable text or images.`,
      );
    }
    if (ocrPages.length > 0) {
      warnings.push(
        `OCR was used on ${summarizePages(ocrPages)}. OCR text can contain mistakes — proofread those pages.`,
      );
    }
    if (!extractImages) {
      warnings.push("Image extraction was turned off.");
    } else if (imageCount === 0) {
      warnings.push("No embedded raster images could be extracted from this PDF (they may be vectors or unusual encodings).");
    }

    return {
      blob,
      pageCount: pages.length,
      textPageCount,
      emptyPages,
      imageCount,
      ocrPages,
      warnings,
      note: PDF_TO_WORD_NOTE,
    };
  } finally {
    if (ocrWorker) await ocrWorker.terminate().catch(() => undefined);
    await destroyPdfJs(doc);
  }
}

/* -------------------------------------------------------------------------- */
/* Extraction                                                                 */
/* -------------------------------------------------------------------------- */

interface Seg {
  text: string;
  size: number;
  font?: string;
  bold?: boolean;
  italic?: boolean;
}

interface TextLine {
  y: number;
  x: number;
  xEnd: number;
  size: number;
  segs: Seg[];
}

interface PageImage {
  /** Distance from top of page in PDF points (for reading order). */
  y: number;
  x: number;
  widthPt: number;
  heightPt: number;
  widthPx: number;
  heightPx: number;
  data: Uint8Array;
  type: "png" | "jpg";
}

interface ExtractedPage {
  width: number;
  height: number;
  lines: TextLine[];
  images: PageImage[];
  marginLeft: number;
  marginRight: number;
  minX: number;
  maxX: number;
  usedOcr?: boolean;
}

interface RawTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
  hasEOL: boolean;
}

const isTextItem = (item: unknown): item is RawTextItem =>
  typeof item === "object" && item !== null && typeof (item as RawTextItem).str === "string";

interface FontMeta {
  font?: string;
  bold: boolean;
  italic: boolean;
}

type TransformFn = (m1: number[], m2: number[]) => number[];

async function extractPage(
  page: PDFPageProxy,
  multiply: TransformFn,
  OPS: Record<string, number>,
  extractImages: boolean,
): Promise<ExtractedPage> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();

  let ops: { fnArray: number[]; argsArray: unknown[] } | null = null;
  try {
    ops = await page.getOperatorList();
  } catch {
    /* optional */
  }

  const fontCache = new Map<string, FontMeta>();
  const fontMeta = (fontName: string): FontMeta => {
    const cached = fontCache.get(fontName);
    if (cached) return cached;
    let meta: FontMeta = { bold: false, italic: false };
    try {
      if (page.commonObjs.has(fontName)) {
        const f = page.commonObjs.get(fontName) as {
          name?: string;
          bold?: boolean;
          italic?: boolean;
          fallbackName?: string;
        };
        const raw = f.name ?? "";
        meta = {
          font: mapFontName(raw, f.fallbackName ?? content.styles[fontName]?.fontFamily),
          bold: !!f.bold || /bold|black|heavy|semibold/i.test(raw),
          italic: !!f.italic || /italic|oblique/i.test(raw),
        };
      }
    } catch {
      /* ignore */
    }
    if (!meta.font) meta.font = mapFontName("", content.styles[fontName]?.fontFamily);
    fontCache.set(fontName, meta);
    return meta;
  };

  const lines: TextLine[] = [];
  let current: TextLine | null = null;

  const startLine = (y: number, x: number, size: number): TextLine => {
    const line: TextLine = { y, x, xEnd: x, size, segs: [] };
    lines.push(line);
    return line;
  };

  for (const item of content.items) {
    if (!isTextItem(item)) continue;
    if (item.str.length === 0) {
      if (item.hasEOL) current = null;
      continue;
    }
    const t = multiply(viewport.transform, item.transform);
    const size = Math.max(1, Math.hypot(t[2], t[3]) || item.height || 10);
    const x = t[4];
    // pdf.js text y is baseline from bottom; convert to top-origin for sorting with images.
    const yFromTop = viewport.height - t[5];
    const length = Math.abs(item.width) || item.str.length * size * 0.5;

    const sameBaseline =
      current !== null && Math.abs(yFromTop - current.y) <= Math.max(2, 0.35 * Math.min(size, current.size));
    const goesBackwards = current !== null && x < current.xEnd - size * 1.5;
    if (!current || !sameBaseline || goesBackwards) current = startLine(yFromTop, x, size);

    const meta = fontMeta(item.fontName);
    let text = item.str;
    if (current.segs.length > 0) {
      const gap = x - current.xEnd;
      const last = current.segs[current.segs.length - 1];
      const endsWithSpace = /\s$/.test(last.text);
      const startsWithSpace = /^\s/.test(text);
      if (gap > size * 2.5) text = "\t" + text.replace(/^\s+/, "");
      else if (gap > size * 0.18 && !endsWithSpace && !startsWithSpace) text = " " + text;
    }

    const last = current.segs[current.segs.length - 1];
    if (
      last &&
      last.font === meta.font &&
      last.bold === meta.bold &&
      last.italic === meta.italic &&
      Math.abs(last.size - size) < 0.6
    ) {
      last.text += text;
    } else {
      current.segs.push({ text, size, font: meta.font, bold: meta.bold, italic: meta.italic });
    }
    current.xEnd = Math.max(current.xEnd, x + length);
    current.size = Math.max(current.size, size);
    if (item.hasEOL) current = null;
  }

  const ordered = mergeMarkerOrder(lines);
  const cleaned = cleanLines(ordered);

  const images = extractImages && ops ? await extractPageImages(page, ops, OPS, multiply, viewport.height) : [];

  let minX = viewport.width;
  let maxX = 0;
  for (const line of cleaned) {
    minX = Math.min(minX, line.x);
    maxX = Math.max(maxX, line.xEnd);
  }
  if (cleaned.length === 0) {
    minX = 72;
    maxX = viewport.width - 72;
  }
  const clampMargin = (v: number) => Math.min(120, Math.max(18, v));
  return {
    width: viewport.width,
    height: viewport.height,
    lines: cleaned,
    images,
    minX,
    maxX,
    marginLeft: clampMargin(minX),
    marginRight: clampMargin(viewport.width - maxX),
  };
}

function mergeMarkerOrder(lines: TextLine[]): TextLine[] {
  const ordered: TextLine[] = [];
  for (const line of lines) {
    const prev = ordered[ordered.length - 1];
    const sameBaseline =
      prev && Math.abs(line.y - prev.y) <= Math.max(2, 0.35 * Math.min(line.size, prev.size));
    if (prev && sameBaseline && line.xEnd <= prev.x + prev.size * 0.5 && prev.x - line.xEnd < prev.size * 4) {
      const gap = prev.x - line.xEnd;
      const joiner = gap > prev.size * 2.5 ? "\t" : " ";
      const merged: Seg[] = [...line.segs, { text: joiner, size: line.size, font: line.segs[0]?.font }, ...prev.segs];
      ordered[ordered.length - 1] = {
        y: prev.y,
        x: line.x,
        xEnd: prev.xEnd,
        size: Math.max(prev.size, line.size),
        segs: merged,
      };
    } else {
      ordered.push(line);
    }
  }
  return ordered;
}

function cleanLines(ordered: TextLine[]): TextLine[] {
  return ordered
    .map((line) => {
      const segs = line.segs.filter((s) => s.text.length > 0);
      if (segs.length > 0) segs[0] = { ...segs[0], text: segs[0].text.replace(/^[ \t]+/, "") };
      const lastIdx = segs.length - 1;
      if (lastIdx >= 0) segs[lastIdx] = { ...segs[lastIdx], text: segs[lastIdx].text.replace(/[ \t]+$/, "") };
      return { ...line, segs: segs.filter((s) => s.text.length > 0) };
    })
    .filter((line) => line.segs.length > 0);
}

async function extractPageImages(
  page: PDFPageProxy,
  ops: { fnArray: number[]; argsArray: unknown[] },
  OPS: Record<string, number>,
  multiply: TransformFn,
  pageHeight: number,
): Promise<PageImage[]> {
  const paintOps = new Set(
    [OPS.paintImageXObject, OPS.paintJpegXObject, OPS.paintImageMaskXObject].filter((v) => typeof v === "number"),
  );
  const images: PageImage[] = [];
  const seen = new Set<string>();

  let ctm = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];

  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i];
    const args = ops.argsArray[i] as unknown[];

    if (fn === OPS.save) {
      stack.push(ctm.slice());
      continue;
    }
    if (fn === OPS.restore) {
      ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
      continue;
    }
    if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
      ctm = multiply(ctm, args.slice(0, 6) as number[]);
      continue;
    }
    if (!paintOps.has(fn)) continue;

    const objId = typeof args?.[0] === "string" ? args[0] : null;
    if (!objId || seen.has(objId)) continue;
    seen.add(objId);

    try {
      const img = await getPdfObject(page, objId);
      const encoded = await encodePdfImage(img);
      if (!encoded) continue;

      const widthPt = Math.abs(ctm[0]) || encoded.widthPx * 0.75;
      const heightPt = Math.abs(ctm[3]) || encoded.heightPx * 0.75;
      const x = ctm[4];
      // Image CTM maps unit square; bottom-left is at (ctm[4], ctm[5]) in PDF coords.
      const yFromTop = pageHeight - (ctm[5] + (ctm[3] >= 0 ? heightPt : 0));

      images.push({
        y: yFromTop,
        x,
        widthPt: Math.max(8, widthPt),
        heightPt: Math.max(8, heightPt),
        widthPx: encoded.widthPx,
        heightPx: encoded.heightPx,
        data: encoded.data,
        type: encoded.type,
      });
    } catch {
      /* skip undecodable image */
    }
  }

  // Cap images per page to keep DOCX size reasonable.
  return images.slice(0, 40);
}

function getPdfObject(page: PDFPageProxy, objId: string): Promise<unknown> {
  const store = objId.startsWith("g_") ? page.commonObjs : page.objs;
  return new Promise((resolve, reject) => {
    try {
      store.get(objId, (value: unknown) => {
        if (value == null) reject(new Error(`Missing PDF object ${objId}`));
        else resolve(value);
      });
    } catch (error) {
      reject(error);
    }
  });
}

interface EncodedImage {
  data: Uint8Array;
  widthPx: number;
  heightPx: number;
  type: "png" | "jpg";
}

async function encodePdfImage(img: unknown): Promise<EncodedImage | null> {
  if (!img || typeof img !== "object") return null;
  const record = img as {
    width?: number;
    height?: number;
    data?: Uint8ClampedArray | Uint8Array | null;
    kind?: number;
    bitmap?: ImageBitmap;
  };

  const width = record.width ?? record.bitmap?.width ?? 0;
  const height = record.height ?? record.bitmap?.height ?? 0;
  if (!width || !height || width * height > 16_000_000) return null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  try {
    if (record.bitmap) {
      ctx.drawImage(record.bitmap, 0, 0);
      try {
        record.bitmap.close();
      } catch {
        /* ignore */
      }
    } else if (record.data) {
      const src = record.data;
      // Heuristic: JPEG byte stream often starts with FF D8
      if (src.length > 3 && src[0] === 0xff && src[1] === 0xd8) {
        return { data: new Uint8Array(src), widthPx: width, heightPx: height, type: "jpg" };
      }
      const rgba = pdfImageDataToRgba(src, width, height, record.kind);
      if (!rgba) return null;
      const copy = new Uint8ClampedArray(rgba.length);
      copy.set(rgba);
      ctx.putImageData(new ImageData(copy, width, height), 0, 0);
    } else {
      return null;
    }

    const blob = await canvasToBlob(canvas, "image/png", 0.92);
    return {
      data: new Uint8Array(await blob.arrayBuffer()),
      widthPx: width,
      heightPx: height,
      type: "png",
    };
  } finally {
    releaseCanvas(canvas);
  }
}

function pdfImageDataToRgba(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  kind?: number,
): Uint8ClampedArray | null {
  const pixels = width * height;
  const out = new Uint8ClampedArray(pixels * 4);
  // pdf.js ImageKind: 1 GRAYSCALE_1BPP, 2 RGB_24BPP, 3 RGBA_32BPP (values vary by version — sniff by length)
  if (data.length >= pixels * 4) {
    out.set(data.subarray(0, pixels * 4));
    return out;
  }
  if (data.length >= pixels * 3 || kind === 2) {
    for (let i = 0, j = 0; i < pixels; i++, j += 3) {
      const o = i * 4;
      out[o] = data[j] ?? 0;
      out[o + 1] = data[j + 1] ?? 0;
      out[o + 2] = data[j + 2] ?? 0;
      out[o + 3] = 255;
    }
    return out;
  }
  if (data.length >= pixels) {
    for (let i = 0; i < pixels; i++) {
      const v = data[i] ?? 0;
      const o = i * 4;
      out[o] = v;
      out[o + 1] = v;
      out[o + 2] = v;
      out[o + 3] = 255;
    }
    return out;
  }
  return null;
}

function mapFontName(raw: string, generic?: string): string {
  let name = raw.replace(/^[A-Z]{6}\+/, "").split(/[-,]/)[0].trim();
  name = name.replace(/(PSMT|PS|MT)$/, "");
  if (name && !/^g_d\d+_f\d+$/.test(name)) {
    return name.replace(/([a-z])([A-Z])/g, "$1 $2");
  }
  switch ((generic ?? "").toLowerCase()) {
    case "serif":
      return "Times New Roman";
    case "monospace":
      return "Courier New";
    default:
      return "Arial";
  }
}

/* -------------------------------------------------------------------------- */
/* OCR                                                                        */
/* -------------------------------------------------------------------------- */

async function createOcrWorker(lang: string) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(lang);
  return worker;
}

async function ocrPage(
  page: PDFPageProxy,
  worker: { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }> },
): Promise<TextLine[]> {
  const rendered = await renderPageToCanvas(page, { scale: 2, background: "#ffffff" });
  try {
    const canvas = rendered.canvas;
    if (!("getContext" in canvas) || canvas instanceof OffscreenCanvas) {
      // Tesseract expects HTMLCanvasElement / ImageBitmap-like; convert Offscreen if needed.
      if (canvas instanceof OffscreenCanvas) {
        const bitmap = canvas.transferToImageBitmap();
        const html = document.createElement("canvas");
        html.width = canvas.width;
        html.height = canvas.height;
        html.getContext("2d")!.drawImage(bitmap, 0, 0);
        bitmap.close();
        const result = await worker.recognize(html);
        return textToLines(result.data.text, canvas.width / rendered.scale, 11);
      }
    }
    const result = await worker.recognize(canvas as HTMLCanvasElement);
    return textToLines(result.data.text, (canvas as HTMLCanvasElement).width / rendered.scale, 11);
  } finally {
    releaseCanvas(rendered.canvas);
  }
}

function textToLines(text: string, pageWidth: number, size: number): TextLine[] {
  const lines: TextLine[] = [];
  const parts = text
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  let y = 72;
  for (const part of parts) {
    lines.push({
      y,
      x: 72,
      xEnd: Math.min(pageWidth - 72, 72 + part.length * size * 0.5),
      size,
      segs: [{ text: part, size, font: "Arial" }],
    });
    y += size * 1.4;
  }
  return lines;
}

/* -------------------------------------------------------------------------- */
/* Structure detection                                                        */
/* -------------------------------------------------------------------------- */

function lineText(line: TextLine): string {
  return line.segs.map((s) => s.text).join("");
}

function estimateBodySize(pages: ExtractedPage[]): number {
  const buckets = new Map<number, number>();
  for (const page of pages) {
    for (const line of page.lines) {
      for (const seg of line.segs) {
        const key = Math.round(seg.size * 2) / 2;
        buckets.set(key, (buckets.get(key) ?? 0) + seg.text.length);
      }
    }
  }
  let best = 11;
  let bestCount = 0;
  for (const [size, count] of buckets) {
    if (count > bestCount) {
      best = size;
      bestCount = count;
    }
  }
  return best;
}

interface Block {
  segs: Seg[];
  lines: number;
  size: number;
  firstX: number;
  lastX: number;
  lastEnd: number;
  lastY: number;
  bullet: boolean;
  centered: boolean;
}

const BULLET_RE =
  /^\s*([\u2022\u25cf\u25cb\u25aa\u25ab\u25a0\u25a1\u2023\u2043\u00b7\u2219\u25e6\uf0b7\uf0a7]|[-\u2013\u2014*])\s+(?=\S)/;
const NUMBERED_RE = /^\s*(\d{1,3}|[A-Za-z])[.)]\s+\S/;
const SENTENCE_END_RE = /[.!?:;\u201d")\]]\s*$/;

function buildBlocks(page: ExtractedPage): Block[] {
  const blocks: Block[] = [];
  const contentWidth = Math.max(100, page.maxX - page.minX);
  const pageCenter = page.width / 2;
  let current: Block | null = null;

  // Sort top-to-bottom (y from top increases downward).
  const lines = page.lines.slice().sort((a, b) => a.y - b.y || a.x - b.x);

  for (const line of lines) {
    const text = lineText(line);
    const bulletMatch = BULLET_RE.exec(text);
    const lineCenter = (line.x + line.xEnd) / 2;
    const centered =
      line.x - page.minX > page.width * 0.08 &&
      Math.abs(lineCenter - pageCenter) < page.width * 0.03 &&
      line.xEnd - line.x < contentWidth * 0.85;

    let startNew = current === null || bulletMatch !== null || NUMBERED_RE.test(text) || centered || current.centered;
    if (current && !startNew) {
      const gap = line.y - current.lastY;
      const lineSize = Math.max(line.size, current.size);
      const sizeChanged = Math.abs(line.size - current.size) > Math.max(1.2, current.size * 0.15);
      const previousWidth = current.lastEnd - page.minX;
      startNew =
        gap > lineSize * 1.75 ||
        gap < 0 ||
        sizeChanged ||
        line.x > current.lastX + lineSize * 1.5 ||
        (!current.bullet && previousWidth < contentWidth * 0.6 && SENTENCE_END_RE.test(blockText(current))) ||
        (previousWidth < contentWidth * 0.45 && !current.bullet);
    }

    const segs = line.segs.map((s) => ({ ...s }));
    if (bulletMatch) {
      segs[0].text = segs[0].text.replace(BULLET_RE, "");
      if (!segs[0].text && segs.length > 1) segs.shift();
    }

    if (startNew || !current) {
      current = {
        segs,
        lines: 1,
        size: line.size,
        firstX: line.x,
        lastX: line.x,
        lastEnd: line.xEnd,
        lastY: line.y,
        bullet: bulletMatch !== null,
        centered,
      };
      blocks.push(current);
    } else {
      joinLine(current, segs);
      current.lines++;
      current.lastX = line.x;
      current.lastEnd = line.xEnd;
      current.lastY = line.y;
      current.size = Math.max(current.size, line.size);
    }
  }
  return blocks;
}

function blockText(block: Block): string {
  return block.segs.map((s) => s.text).join("");
}

function joinLine(block: Block, segs: Seg[]): void {
  const last = block.segs[block.segs.length - 1];
  const first = segs[0];
  if (last && first) {
    if (/[A-Za-z\u00c0-\u024f]-$/.test(last.text) && /^[a-z\u00df-\u00ff]/.test(first.text)) {
      last.text = last.text.slice(0, -1);
    } else if (!/\s$/.test(last.text) && !/^\s/.test(first.text)) {
      last.text += " ";
    }
  }
  for (const seg of segs) {
    const prev = block.segs[block.segs.length - 1];
    if (
      prev &&
      prev.font === seg.font &&
      prev.bold === seg.bold &&
      prev.italic === seg.italic &&
      Math.abs(prev.size - seg.size) < 0.6
    ) {
      prev.text += seg.text;
    } else {
      block.segs.push(seg);
    }
  }
}

type FlowItem =
  | { kind: "block"; y: number; block: Block }
  | { kind: "image"; y: number; image: PageImage };

function buildPageParagraphs(
  page: ExtractedPage,
  bodySize: number,
  docx: typeof import("docx"),
): DocxParagraph[] {
  const flow: FlowItem[] = [
    ...buildBlocks(page).map((block) => ({ kind: "block" as const, y: block.lastY, block })),
    ...page.images.map((image) => ({ kind: "image" as const, y: image.y, image })),
  ].sort((a, b) => a.y - b.y);

  const headings = [docx.HeadingLevel.HEADING_1, docx.HeadingLevel.HEADING_2, docx.HeadingLevel.HEADING_3] as const;
  const paragraphs: DocxParagraph[] = [];
  for (const item of flow) {
    if (item.kind === "image") {
      const img = item.image;
      const maxWidthPx = 520;
      const scale = Math.min(1, maxWidthPx / Math.max(1, img.widthPx));
      const displayW = Math.max(24, Math.round(img.widthPx * scale));
      const displayH = Math.max(24, Math.round(img.heightPx * scale));
      paragraphs.push(
        new docx.Paragraph({
          children: [
            new docx.ImageRun({
              type: img.type,
              data: img.data,
              transformation: { width: displayW, height: displayH },
            }),
          ],
          spacing: { before: 120, after: 120 },
        }),
      );
      continue;
    }

    const block = item.block;
    const text = blockText(block).trim();
    if (!text) continue;

    const ratio = block.size / bodySize;
    const isHeading = !block.bullet && ratio >= 1.25 && text.length <= 200 && block.lines <= 3;
    const heading = isHeading ? headings[ratio >= 1.8 ? 0 : ratio >= 1.45 ? 1 : 2] : undefined;

    const runs: DocxTextRun[] = [];
    for (const seg of block.segs) {
      const parts = seg.text.split("\t");
      parts.forEach((part, i) => {
        if (i > 0) runs.push(new docx.TextRun({ children: [new docx.Tab()] }));
        if (part) {
          runs.push(
            new docx.TextRun({
              text: part,
              size: Math.max(2, Math.round(seg.size * 2)),
              font: seg.font,
              bold: seg.bold || undefined,
              italics: seg.italic || undefined,
            }),
          );
        }
      });
    }
    if (runs.length === 0) continue;

    const indentPt = block.bullet || block.centered ? 0 : Math.max(0, block.firstX - page.minX);
    paragraphs.push(
      new docx.Paragraph({
        children: runs,
        heading,
        alignment: block.centered ? docx.AlignmentType.CENTER : undefined,
        numbering: block.bullet ? { reference: "bullets", level: 0 } : undefined,
        indent: indentPt > block.size * 1.5 ? { left: Math.round(Math.min(indentPt, page.width * 0.5) * 20) } : undefined,
        spacing: { after: block.bullet ? 60 : heading ? 160 : 140 },
      }),
    );
  }
  return paragraphs;
}

function summarizePages(pages: number[]): string {
  if (pages.length <= 5) return `page${pages.length === 1 ? "" : "s"} ${pages.join(", ")}`;
  return `pages ${pages.slice(0, 5).join(", ")} and ${pages.length - 5} more`;
}

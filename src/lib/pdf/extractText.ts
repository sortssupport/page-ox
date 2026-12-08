import type { Paragraph as DocxParagraph } from "docx";
import type { PDFPageProxy } from "pdfjs-dist";
import { destroyPdfJs, loadPdfJs, resolvePageSelection } from "./loadPdf";
import { releaseCanvas, renderPageToCanvas } from "./preview";
import type { BasePdfOptions, PageSelection, PdfInput } from "./types";
import { throwIfAborted, yieldToMain } from "@/lib/utils";

export interface ExtractTextOptions extends BasePdfOptions {
  pages?: PageSelection;
  password?: string;
  maxSizeMB?: number;
  ocr?: boolean;
  ocrLanguage?: string;
}

export interface ExtractedTextPage {
  pageNumber: number;
  text: string;
  paragraphs: string[];
  usedOcr: boolean;
}

export interface ExtractTextResult {
  text: string;
  txtBlob: Blob;
  docxBlob: Blob;
  pages: ExtractedTextPage[];
  ocrPages: number[];
  emptyPages: number[];
}

interface RawTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  hasEOL: boolean;
}

interface PositionedText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hasEOL: boolean;
}

interface TextLine {
  y: number;
  height: number;
  items: PositionedText[];
}

const isTextItem = (item: unknown): item is RawTextItem =>
  typeof item === "object" &&
  item !== null &&
  typeof (item as RawTextItem).str === "string" &&
  Array.isArray((item as RawTextItem).transform);

function lineText(line: TextLine): string {
  const sorted = line.items.slice().sort((a, b) => a.x - b.x);
  let output = "";
  let end = 0;
  for (const item of sorted) {
    const text = item.text.replace(/\s+/g, " ");
    if (!text) continue;
    const gap = item.x - end;
    if (output && !/\s$/.test(output) && !/^\s/.test(text) && gap > Math.max(1.5, item.height * 0.12)) {
      output += " ";
    }
    output += text;
    end = Math.max(end, item.x + Math.abs(item.width));
  }
  return output.trim();
}

function linesToParagraphs(lines: TextLine[]): string[] {
  const paragraphs: string[] = [];
  let current = "";
  let previous: TextLine | null = null;
  for (const line of lines) {
    const text = lineText(line);
    if (!text) continue;
    const verticalGap = previous ? previous.y - line.y : 0;
    const paragraphBreak =
      current.length > 0 &&
      previous !== null &&
      (verticalGap > Math.max(previous.height, line.height) * 1.65 ||
        previous.items.some((item) => item.hasEOL));

    if (paragraphBreak) {
      paragraphs.push(current.trim());
      current = text;
    } else if (!current) {
      current = text;
    } else if (current.endsWith("-") && /^[a-z]/.test(text)) {
      current = current.slice(0, -1) + text;
    } else {
      current += ` ${text}`;
    }
    previous = line;
  }
  if (current.trim()) paragraphs.push(current.trim());
  return paragraphs;
}

async function extractNativeParagraphs(page: PDFPageProxy): Promise<string[]> {
  const content = await page.getTextContent();
  const positioned: PositionedText[] = [];
  for (const rawItem of content.items) {
    if (!isTextItem(rawItem)) continue;
    const item = rawItem as RawTextItem;
    positioned.push({
      text: item.str,
      x: item.transform[4] ?? 0,
      y: item.transform[5] ?? 0,
      width: item.width ?? 0,
      height: Math.max(1, Math.abs(item.height || item.transform[3] || 10)),
      hasEOL: Boolean(item.hasEOL),
    });
  }
  positioned.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines: TextLine[] = [];
  for (const item of positioned) {
    const line = lines.find(
      (candidate) => Math.abs(candidate.y - item.y) <= Math.max(2, Math.min(candidate.height, item.height) * 0.35),
    );
    if (line) {
      line.items.push(item);
      line.height = Math.max(line.height, item.height);
    } else {
      lines.push({ y: item.y, height: item.height, items: [item] });
    }
  }
  lines.sort((a, b) => b.y - a.y || Math.min(...a.items.map((item) => item.x)) - Math.min(...b.items.map((item) => item.x)));
  return linesToParagraphs(lines);
}

async function ocrPage(
  page: PDFPageProxy,
  worker: { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }> },
): Promise<string[]> {
  const rendered = await renderPageToCanvas(page, { scale: 2, background: "#ffffff" });
  let htmlCanvas: HTMLCanvasElement | null = null;
  try {
    if (rendered.canvas instanceof OffscreenCanvas) {
      const bitmap = rendered.canvas.transferToImageBitmap();
      htmlCanvas = document.createElement("canvas");
      htmlCanvas.width = rendered.canvas.width;
      htmlCanvas.height = rendered.canvas.height;
      htmlCanvas.getContext("2d")?.drawImage(bitmap, 0, 0);
      bitmap.close();
    } else {
      htmlCanvas = rendered.canvas;
    }
    const result = await worker.recognize(htmlCanvas);
    return result.data.text
      .replace(/\r/g, "")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.split("\n").map((line) => line.trim()).filter(Boolean).join(" "))
      .filter(Boolean);
  } finally {
    releaseCanvas(rendered.canvas);
  }
}

async function buildDocx(pages: readonly ExtractedTextPage[]): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun } = await import("docx");
  const children: DocxParagraph[] = [];
  pages.forEach((page, pageIndex) => {
    const paragraphs = page.paragraphs.length > 0 ? page.paragraphs : [""];
    paragraphs.forEach((text, paragraphIndex) => {
      children.push(
        new Paragraph({
          children: [new TextRun(text)],
          pageBreakBefore: pageIndex > 0 && paragraphIndex === 0,
          spacing: { after: 160 },
        }),
      );
    });
  });
  const document = new Document({
    creator: "Page Xo",
    title: "Extracted PDF text",
    description: "Text extracted locally from a PDF",
    sections: [{ children }],
  });
  return Packer.toBlob(document);
}

/** Extract selectable text, with optional OCR fallback, and package TXT and DOCX outputs. */
export async function extractTextFromPdf(
  input: PdfInput,
  options: ExtractTextOptions = {},
): Promise<ExtractTextResult> {
  const { signal, onProgress, password, maxSizeMB, ocr = false, ocrLanguage = "eng" } = options;
  const doc = await loadPdfJs(input, { password, maxSizeMB });
  let worker: Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>> | null = null;

  try {
    const indexes =
      options.pages === undefined
        ? Array.from({ length: doc.numPages }, (_, index) => index)
        : resolvePageSelection(options.pages, doc.numPages);
    if (indexes.length === 0) throw new Error("Select at least one page to extract.");

    const pages: ExtractedTextPage[] = [];
    for (let position = 0; position < indexes.length; position++) {
      throwIfAborted(signal);
      const pageNumber = indexes[position] + 1;
      onProgress?.(
        Math.round((position / indexes.length) * 75),
        `Reading page ${pageNumber} of ${doc.numPages}`,
      );
      const page = await doc.getPage(pageNumber);
      try {
        let paragraphs = await extractNativeParagraphs(page);
        let usedOcr = false;
        const nativeLength = paragraphs.join("").replace(/\s/g, "").length;
        if (ocr && nativeLength < 12) {
          onProgress?.(
            Math.round((position / indexes.length) * 75),
            `Running OCR on page ${pageNumber}`,
          );
          if (!worker) {
            const { createWorker } = await import("tesseract.js");
            worker = await createWorker(ocrLanguage);
          }
          const recognized = await ocrPage(page, worker);
          if (recognized.join("").replace(/\s/g, "").length > nativeLength) {
            paragraphs = recognized;
            usedOcr = true;
          }
          throwIfAborted(signal);
        }
        pages.push({ pageNumber, paragraphs, text: paragraphs.join("\n\n"), usedOcr });
      } finally {
        page.cleanup();
      }
      await yieldToMain();
    }

    onProgress?.(85, "Building TXT and DOCX files");
    const text = pages.map((page) => page.text).join("\n\n\f\n\n");
    const txtBlob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const docxBlob = await buildDocx(pages);
    onProgress?.(100, "Text files are ready");
    return {
      text,
      txtBlob,
      docxBlob,
      pages,
      ocrPages: pages.filter((page) => page.usedOcr).map((page) => page.pageNumber),
      emptyPages: pages.filter((page) => !page.text.trim()).map((page) => page.pageNumber),
    };
  } finally {
    if (worker) await worker.terminate();
    await destroyPdfJs(doc);
  }
}

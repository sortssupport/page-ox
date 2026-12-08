import type { PDFPageProxy } from "pdfjs-dist";
import { destroyPdfJs, getPdfJs, loadPdfJs } from "./loadPdf";
import { renderPageToCanvas, releaseCanvas } from "./preview";
import { zipFiles } from "./split";
import type { BasePdfOptions, PdfInput } from "./types";
import { bytesToBlob, throwIfAborted, yieldToMain } from "@/lib/utils";

export type CsvDelimiter = "," | ";" | "\t" | "|";

export interface PdfToCsvOptions extends BasePdfOptions {
  password?: string;
  maxSizeMB?: number;
  /** Maximum X distance in PDF points for text starts to share a column. Default 22. */
  columnThreshold?: number;
  /** Force every detected table to this many columns. */
  columnCount?: number;
  /** Run OCR on pages with no selectable text. */
  ocr?: boolean;
  ocrLanguage?: string;
}

export interface ExtractedTable {
  id: string;
  page: number;
  rows: string[][];
  columnCount: number;
}

export interface PdfToCsvResult {
  tables: ExtractedTable[];
  pageCount: number;
  ocrPages: number[];
  warnings: string[];
}

export interface CsvExportResult {
  blob: Blob;
  filename: string;
  zipped: boolean;
}

interface PositionedText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PositionedRow {
  y: number;
  height: number;
  items: PositionedText[];
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

/** Extract positioned PDF.js text and infer one or more row/column tables. */
export async function pdfToCsv(input: PdfInput, options: PdfToCsvOptions = {}): Promise<PdfToCsvResult> {
  const pdfjs = await getPdfJs();
  const doc = await loadPdfJs(input, { password: options.password, maxSizeMB: options.maxSizeMB });
  const tables: ExtractedTable[] = [];
  const ocrPages: number[] = [];
  const warnings: string[] = [];
  let ocrWorker: Awaited<ReturnType<typeof createOcrWorker>> | null = null;

  try {
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      throwIfAborted(options.signal);
      options.onProgress?.(
        Math.round(((pageNumber - 1) / doc.numPages) * 80),
        `Reading page ${pageNumber} of ${doc.numPages}`,
      );
      const page = await doc.getPage(pageNumber);
      try {
        const content = await page.getTextContent();
        const items: PositionedText[] = [];
        for (const rawItem of content.items) {
          if (!isTextItem(rawItem)) continue;
          const item = toPositionedText(rawItem, page, pdfjs.Util.transform);
          if (item.text.length > 0) items.push(item);
        }

        let pageTables: string[][][] = [];
        if (items.length > 0) {
          const rows = clusterRows(items);
          pageTables = detectTables(rows, options.columnThreshold ?? 22, options.columnCount);
        } else if (options.ocr) {
          options.onProgress?.(
            Math.round(((pageNumber - 1) / doc.numPages) * 80),
            `Running OCR on page ${pageNumber}`,
          );
          if (!ocrWorker) ocrWorker = await createOcrWorker(options.ocrLanguage ?? "eng");
          pageTables = await ocrTables(page, ocrWorker, options.columnCount);
          ocrPages.push(pageNumber);
        }

        pageTables.forEach((rows, index) => {
          const columnCount = Math.max(0, ...rows.map((row) => row.length));
          if (rows.length >= 2 && columnCount >= 2) {
            tables.push({
              id: `page-${pageNumber}-table-${index + 1}`,
              page: pageNumber,
              rows: rows.map((row) => padRow(row, columnCount)),
              columnCount,
            });
          }
        });
      } finally {
        page.cleanup();
      }
      await yieldToMain();
    }

    if (ocrPages.length) warnings.push("OCR was used on image-only pages. Proofread values and column alignment.");
    if (tables.length === 0) {
      warnings.push(
        options.ocr
          ? "No table-shaped text could be detected, including on OCR pages."
          : "No table-shaped selectable text was detected. Enable OCR for scanned pages.",
      );
    }
    options.onProgress?.(100, "Done");
    return { tables, pageCount: doc.numPages, ocrPages, warnings };
  } finally {
    if (ocrWorker) await ocrWorker.terminate().catch(() => undefined);
    await destroyPdfJs(doc);
  }
}

function isTextItem(item: unknown): item is TextItemLike {
  return (
    typeof item === "object" &&
    item !== null &&
    typeof (item as TextItemLike).str === "string" &&
    Array.isArray((item as TextItemLike).transform)
  );
}

function toPositionedText(
  item: TextItemLike,
  page: PDFPageProxy,
  transform: (m1: number[], m2: number[]) => number[],
): PositionedText {
  const viewport = page.getViewport({ scale: 1 });
  const matrix = transform(viewport.transform, item.transform);
  const height = Math.max(1, Math.hypot(matrix[2], matrix[3]) || item.height || 10);
  return {
    text: item.str.replace(/\s+/g, " ").trim(),
    x: matrix[4],
    // Applying the viewport transform already converts PDF bottom-origin Y
    // coordinates to display-space top-origin coordinates.
    y: matrix[5],
    width: Math.max(1, Math.abs(item.width)),
    height,
  };
}

function clusterRows(items: PositionedText[]): PositionedRow[] {
  const sorted = items.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: PositionedRow[] = [];
  for (const item of sorted) {
    let best: PositionedRow | undefined;
    let bestDistance = Infinity;
    for (let index = Math.max(0, rows.length - 4); index < rows.length; index++) {
      const candidate = rows[index];
      const distance = Math.abs(candidate.y - item.y);
      const tolerance = Math.max(2.5, Math.min(candidate.height, item.height) * 0.45);
      if (distance <= tolerance && distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    if (best) {
      const count = best.items.length;
      best.y = (best.y * count + item.y) / (count + 1);
      best.height = Math.max(best.height, item.height);
      best.items.push(item);
    } else {
      rows.push({ y: item.y, height: item.height, items: [item] });
    }
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x);
  return rows.sort((a, b) => a.y - b.y);
}

function detectTables(rows: PositionedRow[], threshold: number, forcedColumnCount?: number): string[][][] {
  if (rows.length < 2) return [];
  const groups: PositionedRow[][] = [];
  let current: PositionedRow[] = [];
  const push = () => {
    if (current.length >= 2) groups.push(current);
    current = [];
  };

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const previous = current[current.length - 1];
    const verticalGap = previous ? row.y - previous.y : 0;
    const likelyTabular = row.items.length >= 2 || Boolean(forcedColumnCount);
    if (!likelyTabular || (previous && verticalGap > Math.max(24, previous.height * 2.8))) {
      push();
      if (likelyTabular) current.push(row);
    } else {
      current.push(row);
    }
  }
  push();

  return groups
    .map((group) => rowsToCells(group, threshold, forcedColumnCount))
    .filter((table) => table.length >= 2 && Math.max(...table.map((row) => row.length)) >= 2);
}

function rowsToCells(rows: PositionedRow[], threshold: number, forcedColumnCount?: number): string[][] {
  const starts = rows.flatMap((row) => row.items.map((item) => item.x));
  const centers = forcedColumnCount
    ? kMeans(starts, Math.max(2, Math.min(20, Math.floor(forcedColumnCount))))
    : clusterStarts(starts, Math.max(4, Math.min(100, threshold)));
  if (centers.length < 2) return [];

  return rows.map((row) => {
    const cells = Array.from({ length: centers.length }, () => "");
    for (const item of row.items) {
      const column = nearestCenter(item.x, centers);
      const joiner = cells[column] && !/\s$/.test(cells[column]) ? " " : "";
      cells[column] += joiner + item.text;
    }
    return cells.map((cell) => cell.trim());
  });
}

function clusterStarts(values: number[], threshold: number): number[] {
  const sorted = values.slice().sort((a, b) => a - b);
  const clusters: number[][] = [];
  for (const value of sorted) {
    const current = clusters[clusters.length - 1];
    const center = current ? current.reduce((sum, item) => sum + item, 0) / current.length : 0;
    if (!current || Math.abs(value - center) > threshold) clusters.push([value]);
    else current.push(value);
  }
  // A column should occur on at least two rows. Keep sparse columns only when all are sparse.
  const recurring = clusters.filter((cluster) => cluster.length >= 2);
  const chosen = recurring.length >= 2 ? recurring : clusters;
  return chosen.map((cluster) => cluster.reduce((sum, item) => sum + item, 0) / cluster.length);
}

function kMeans(values: number[], count: number): number[] {
  if (!values.length) return [];
  const sorted = values.slice().sort((a, b) => a - b);
  let centers = Array.from({ length: count }, (_, index) => {
    const position = Math.round((index / Math.max(1, count - 1)) * (sorted.length - 1));
    return sorted[position];
  });
  for (let iteration = 0; iteration < 20; iteration++) {
    const buckets = Array.from({ length: count }, () => [] as number[]);
    for (const value of sorted) buckets[nearestCenter(value, centers)].push(value);
    centers = centers.map((center, index) => {
      const bucket = buckets[index];
      return bucket.length ? bucket.reduce((sum, value) => sum + value, 0) / bucket.length : center;
    });
  }
  return centers.sort((a, b) => a - b);
}

function nearestCenter(value: number, centers: number[]): number {
  let best = 0;
  for (let index = 1; index < centers.length; index++) {
    if (Math.abs(value - centers[index]) < Math.abs(value - centers[best])) best = index;
  }
  return best;
}

async function createOcrWorker(language: string) {
  const { createWorker } = await import("tesseract.js");
  return createWorker(language);
}

async function ocrTables(
  page: PDFPageProxy,
  worker: Awaited<ReturnType<typeof createOcrWorker>>,
  forcedColumnCount?: number,
): Promise<string[][][]> {
  const rendered = await renderPageToCanvas(page, { scale: 2, background: "#ffffff" });
  try {
    const result = await worker.recognize(rendered.canvas as HTMLCanvasElement);
    const rows = result.data.text
      .replace(/\r/g, "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(/\t+|\s{2,}/).map((cell) => cell.trim()).filter(Boolean));
    if (forcedColumnCount) {
      return [rows.map((row) => normalizeOcrRow(row, forcedColumnCount)).filter((row) => row.some(Boolean))];
    }
    const groups: string[][][] = [];
    let current: string[][] = [];
    for (const row of rows) {
      if (row.length >= 2) current.push(row);
      else if (current.length) {
        if (current.length >= 2) groups.push(current);
        current = [];
      }
    }
    if (current.length >= 2) groups.push(current);
    return groups;
  } finally {
    releaseCanvas(rendered.canvas);
  }
}

function normalizeOcrRow(row: string[], count: number): string[] {
  if (row.length <= count) return padRow(row, count);
  return [...row.slice(0, count - 1), row.slice(count - 1).join(" ")];
}

function padRow(row: string[], count: number): string[] {
  return Array.from({ length: count }, (_, index) => row[index] ?? "");
}

/** RFC 4180-style escaping, adjusted for the selected delimiter. */
export function tableToCsv(rows: readonly (readonly string[])[], delimiter: CsvDelimiter = ","): string {
  return rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value ?? "");
          return text.includes(delimiter) || /["\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(delimiter),
    )
    .join("\r\n");
}

/** Build one CSV, or a ZIP containing one CSV per detected table. */
export async function exportCsvTables(
  tables: readonly ExtractedTable[],
  baseName = "document",
  delimiter: CsvDelimiter = ",",
): Promise<CsvExportResult> {
  if (tables.length === 0) throw new Error("No tables are available to export.");
  const files = tables.map((table, index) => ({
    filename: `${baseName}_page_${table.page}_table_${index + 1}.csv`,
    blob: bytesToBlob(new TextEncoder().encode(`\ufeff${tableToCsv(table.rows, delimiter)}`), "text/csv;charset=utf-8"),
  }));
  if (files.length === 1) return { blob: files[0].blob, filename: files[0].filename, zipped: false };
  return {
    blob: await zipFiles(files),
    filename: `${baseName}_tables.zip`,
    zipped: true,
  };
}

import { degrees, PDFDocument } from "pdf-lib";
import { loadPdfLib, savePdf } from "./loadPdf";
import { toPoints, type LengthUnit } from "./jpgToPdf";
import type { PdfInput, PdfResult } from "./types";

export type ResizePageSize = "a4" | "a3" | "a5" | "letter" | "legal" | "custom";
export type ResizeOrientation = "portrait" | "landscape";

export interface ResizePdfOptions {
  pageSize?: ResizePageSize;
  orientation?: ResizeOrientation;
  customSize?: { width: number; height: number; unit: Exclude<LengthUnit, "pt"> };
  margin?: number;
  marginUnit?: LengthUnit;
}

export const RESIZE_PAGE_SIZES_PT = {
  a4: { width: 595.28, height: 841.89 },
  a3: { width: 841.89, height: 1190.55 },
  a5: { width: 419.53, height: 595.28 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
} as const;

export function resolveResizeDimensions(options: ResizePdfOptions): { width: number; height: number } {
  const pageSize = options.pageSize ?? "a4";
  let base: { width: number; height: number };
  if (pageSize === "custom") {
    const custom = options.customSize;
    if (!custom || !(custom.width > 0) || !(custom.height > 0)) {
      throw new Error("Enter a valid custom page width and height.");
    }
    base = {
      width: toPoints(custom.width, custom.unit),
      height: toPoints(custom.height, custom.unit),
    };
  } else {
    base = RESIZE_PAGE_SIZES_PT[pageSize];
  }

  if (base.width < 36 || base.height < 36 || base.width > 14400 || base.height > 14400) {
    throw new Error("Page dimensions must be between 0.5 and 200 inches.");
  }
  const short = Math.min(base.width, base.height);
  const long = Math.max(base.width, base.height);
  return options.orientation === "landscape"
    ? { width: long, height: short }
    : { width: short, height: long };
}

/** Rebuild every page at the target size and draw its original content proportionally inside the margins. */
export async function resizePdf(input: PdfInput, options: ResizePdfOptions = {}): Promise<PdfResult> {
  const source = await loadPdfLib(input);
  const output = await PDFDocument.create();
  const target = resolveResizeDimensions(options);
  const margin = Math.max(0, toPoints(options.margin ?? 0, options.marginUnit ?? "mm"));
  const availableWidth = target.width - margin * 2;
  const availableHeight = target.height - margin * 2;
  if (availableWidth <= 0 || availableHeight <= 0) {
    throw new Error("Margins leave no room for page content.");
  }

  const sourcePages = source.getPages();
  const embeddedPages = await output.embedPages(sourcePages);
  for (let index = 0; index < sourcePages.length; index++) {
    const sourcePage = sourcePages[index];
    const embedded = embeddedPages[index];
    const rotation = ((sourcePage.getRotation().angle % 360) + 360) % 360;
    const rotated = rotation === 90 || rotation === 270;
    const visibleWidth = rotated ? embedded.height : embedded.width;
    const visibleHeight = rotated ? embedded.width : embedded.height;
    const scale = Math.min(availableWidth / visibleWidth, availableHeight / visibleHeight);
    const drawnWidth = visibleWidth * scale;
    const drawnHeight = visibleHeight * scale;
    const left = (target.width - drawnWidth) / 2;
    const bottom = (target.height - drawnHeight) / 2;
    const page = output.addPage([target.width, target.height]);

    if (rotation === 90) {
      page.drawPage(embedded, { x: left + embedded.height * scale, y: bottom, xScale: scale, yScale: scale, rotate: degrees(90) });
    } else if (rotation === 180) {
      page.drawPage(embedded, { x: left + embedded.width * scale, y: bottom + embedded.height * scale, xScale: scale, yScale: scale, rotate: degrees(180) });
    } else if (rotation === 270) {
      page.drawPage(embedded, { x: left, y: bottom + embedded.width * scale, xScale: scale, yScale: scale, rotate: degrees(270) });
    } else {
      page.drawPage(embedded, { x: left, y: bottom, xScale: scale, yScale: scale });
    }
  }

  return { blob: await savePdf(output), pageCount: output.getPageCount() };
}

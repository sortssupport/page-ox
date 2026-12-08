import { degrees } from "pdf-lib";
import { loadPdfLib, resolvePageSelection, savePdf } from "./loadPdf";
import type { PageSelection, PdfInput, PdfResult } from "./types";

export type RotateAngle = 90 | 180 | 270;

export interface RotatePdfOptions {
  /** Clockwise degrees added to each selected page's current rotation. */
  angle?: RotateAngle | -90 | -180 | -270;
  /** Pages to rotate with `angle`. Defaults to all pages. */
  pages?: PageSelection;
  /**
   * Per-page rotations keyed by 0-based page index (clockwise degrees to add; any multiple of 90).
   * Applied in addition to `angle` / `pages`.
   */
  perPage?: Readonly<Record<number, number>>;
}

export function normalizeRotation(angle: number): 0 | 90 | 180 | 270 {
  if (!Number.isFinite(angle) || angle % 90 !== 0) {
    throw new Error("Rotation must be a multiple of 90 degrees.");
  }
  return ((((angle % 360) + 360) % 360) as 0 | 90 | 180 | 270);
}

/** Human-readable orientation label for a page rotation. */
export function orientationLabel(angle: number): string {
  const a = normalizeRotation(angle);
  if (a === 0) return "0° upright";
  if (a === 90) return "90° clockwise";
  if (a === 180) return "180° upside down";
  return "270° / 90° left";
}

/** Read the current /Rotate value of every page (0, 90, 180 or 270). */
export async function getPageRotations(input: PdfInput): Promise<(0 | 90 | 180 | 270)[]> {
  const doc = await loadPdfLib(input);
  return doc.getPageIndices().map((i) => normalizeRotation(doc.getPage(i).getRotation().angle));
}

/** Rotate pages of a PDF clockwise. Writes a permanent /Rotate into the PDF via pdf-lib. */
export async function rotatePdf(input: PdfInput, options: RotatePdfOptions = {}): Promise<PdfResult> {
  const doc = await loadPdfLib(input);
  const pageCount = doc.getPageCount();
  const additions = new Map<number, number>();

  if (options.angle !== undefined) {
    const selected = options.pages === undefined ? doc.getPageIndices() : resolvePageSelection(options.pages, pageCount);
    for (const index of selected) additions.set(index, (additions.get(index) ?? 0) + options.angle);
  }
  if (options.perPage) {
    for (const [key, angle] of Object.entries(options.perPage)) {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
        throw new RangeError(`Page ${index + 1} is out of range (this document has ${pageCount} pages).`);
      }
      additions.set(index, (additions.get(index) ?? 0) + angle);
    }
  }
  if (additions.size === 0) throw new Error("Choose a rotation angle and at least one page to rotate.");

  for (const [index, angle] of additions) {
    const page = doc.getPage(index);
    const next = normalizeRotation(page.getRotation().angle + normalizeRotation(angle));
    page.setRotation(degrees(next));
  }

  return { blob: await savePdf(doc), pageCount };
}

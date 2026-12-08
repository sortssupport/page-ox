import {
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFRef,
  PDFString,
  type PDFContext,
  type PDFObject,
} from "pdf-lib";
import { loadPdfLib, savePdf } from "./loadPdf";
import type { BasePdfOptions, PdfInput, PdfResult } from "./types";
import { throwIfAborted, yieldToMain } from "@/lib/utils";

export interface PdfAnnotation {
  /** Stable for the loaded file and suitable for selection in the UI. */
  id: string;
  page: number;
  type: string;
  contents?: string;
  author?: string;
  rectangle?: [number, number, number, number];
  indirect: boolean;
}

export interface AnnotationListResult {
  annotations: PdfAnnotation[];
  pageCount: number;
}

export interface RemoveAnnotationsOptions extends BasePdfOptions {
  /** Annotation IDs returned by listPdfAnnotations. Omit to remove every annotation. */
  annotationIds?: readonly string[];
  /** Optional 1-based pages. When present, only annotations on these pages are considered. */
  pages?: readonly number[];
}

const FRIENDLY_TYPES: Record<string, string> = {
  Highlight: "Highlight",
  Text: "Text note",
  Link: "Link",
  FreeText: "FreeText",
  Stamp: "Stamp",
  Underline: "Underline",
  StrikeOut: "Strikeout",
  Squiggly: "Squiggly",
  Ink: "Ink",
  Square: "Square",
  Circle: "Circle",
  Line: "Line",
  Polygon: "Polygon",
  PolyLine: "Polyline",
  FileAttachment: "File attachment",
  Sound: "Sound",
  Movie: "Movie",
  Screen: "Screen",
  Widget: "Form widget",
  Popup: "Popup",
  Caret: "Caret",
  Redact: "Redaction",
  Watermark: "Watermark",
  "3D": "3D",
  RichMedia: "Rich media",
};

/** List page annotations without changing page content streams. */
export async function listPdfAnnotations(input: PdfInput): Promise<AnnotationListResult> {
  const doc = await loadPdfLib(input);
  const annotations: PdfAnnotation[] = [];

  doc.getPages().forEach((page, pageIndex) => {
    const annots = page.node.Annots();
    if (!annots) return;
    for (let index = 0; index < annots.size(); index++) {
      const raw = annots.get(index);
      const dict = lookupAnnotation(doc.context, raw);
      if (!dict) continue;
      annotations.push(describeAnnotation(dict, raw, pageIndex, index));
    }
  });

  return { annotations, pageCount: doc.getPageCount() };
}

/** Remove selected annotations, or all annotations when no ID list is supplied. */
export async function removePdfAnnotations(
  input: PdfInput,
  options: RemoveAnnotationsOptions = {},
): Promise<PdfResult & { removedCount: number }> {
  const doc = await loadPdfLib(input);
  const selected = options.annotationIds ? new Set(options.annotationIds) : null;
  const targetPages = options.pages ? new Set(options.pages) : null;
  let removedCount = 0;

  for (let pageIndex = 0; pageIndex < doc.getPageCount(); pageIndex++) {
    throwIfAborted(options.signal);
    if (targetPages && !targetPages.has(pageIndex + 1)) continue;
    const page = doc.getPage(pageIndex);
    const annots = page.node.Annots();
    if (!annots) continue;

    if (!selected) {
      removedCount += annots.size();
      // Delete only /Annots. Contents/Resources and the page content streams remain untouched.
      page.node.delete(PDFName.Annots);
    } else {
      for (let index = annots.size() - 1; index >= 0; index--) {
        const raw = annots.get(index);
        const id = annotationId(raw, pageIndex, index);
        if (selected.has(id)) {
          annots.remove(index);
          removedCount++;
        }
      }
      if (annots.size() === 0) page.node.delete(PDFName.Annots);
    }

    options.onProgress?.(
      Math.round(((pageIndex + 1) / doc.getPageCount()) * 80),
      `Checking page ${pageIndex + 1} of ${doc.getPageCount()}`,
    );
    await yieldToMain();
  }

  if (selected && removedCount !== selected.size) {
    throw new Error("Some selected annotations could not be matched. Reload the file and try again.");
  }
  if (removedCount === 0) throw new Error("No matching annotations were selected.");

  options.onProgress?.(90, "Saving cleaned PDF");
  const blob = await savePdf(doc);
  options.onProgress?.(100, "Done");
  return { blob, pageCount: doc.getPageCount(), removedCount };
}

function lookupAnnotation(context: PDFContext, raw: PDFObject): PDFDict | undefined {
  // PDFContext resolves both direct dictionaries and indirect references.
  return context.lookupMaybe(raw, PDFDict) as PDFDict | undefined;
}

function annotationId(raw: PDFObject, pageIndex: number, index: number): string {
  const object = raw instanceof PDFRef ? raw.tag : `direct-${index}`;
  return `page-${pageIndex + 1}-${object}`;
}

function describeAnnotation(dict: PDFDict, raw: PDFObject, pageIndex: number, index: number): PdfAnnotation {
  const subtype = dict.lookupMaybe(PDFName.of("Subtype"), PDFName)?.decodeText() ?? "Unknown";
  const rectangle = readRectangle(dict.lookupMaybe(PDFName.of("Rect"), PDFArray));
  return {
    id: annotationId(raw, pageIndex, index),
    page: pageIndex + 1,
    type: FRIENDLY_TYPES[subtype] ?? subtype,
    contents: readText(dict, "Contents"),
    author: readText(dict, "T"),
    rectangle,
    indirect: raw instanceof PDFRef,
  };
}

function readText(dict: PDFDict, key: string): string | undefined {
  const value = dict.lookupMaybe(PDFName.of(key), PDFString, PDFHexString);
  if (!value) return undefined;
  try {
    return value.decodeText().trim() || undefined;
  } catch {
    return undefined;
  }
}

function readRectangle(array?: PDFArray): [number, number, number, number] | undefined {
  if (!array || array.size() < 4) return undefined;
  try {
    const rect = array.asRectangle();
    return [rect.x, rect.y, rect.x + rect.width, rect.y + rect.height];
  } catch {
    return undefined;
  }
}

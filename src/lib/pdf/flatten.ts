import {
  drawObject,
  PDFArray,
  PDFDict,
  PDFName,
  PDFRef,
  PDFStream,
  popGraphicsState,
  pushGraphicsState,
  translate,
} from "pdf-lib";
import { loadPdfLib, savePdf } from "./loadPdf";
import type { PdfInput, PdfResult } from "./types";

export interface FlattenPdfResult extends PdfResult {
  flattenedFields: number;
  flattenedAnnotations: number;
  remainingAnnotations: number;
}

/**
 * Flatten AcroForm widgets with pdf-lib, then burn normal appearance streams for
 * supported non-widget annotations. Unsupported annotations are retained so visible
 * information is not silently discarded.
 */
export async function flattenPdf(input: PdfInput): Promise<FlattenPdfResult> {
  const doc = await loadPdfLib(input);
  const form = doc.getForm();
  const fields = form.getFields();
  const flattenedFields = fields.length;
  if (flattenedFields > 0) form.flatten({ updateFieldAppearances: true });

  let flattenedAnnotations = 0;
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let index = annots.size() - 1; index >= 0; index--) {
      const annotationObject = annots.get(index);
      const annotation = doc.context.lookupMaybe(annotationObject, PDFDict);
      if (!annotation) continue;
      const subtype = annotation.lookupMaybe(PDFName.of("Subtype"), PDFName)?.decodeText();
      if (subtype === "Widget") continue;
      const rectangle = annotation.lookupMaybe(PDFName.of("Rect"), PDFArray);
      const appearanceDictionary = annotation.lookupMaybe(PDFName.of("AP"), PDFDict);
      if (!rectangle || !appearanceDictionary) continue;

      let normalAppearance = appearanceDictionary.get(PDFName.of("N"));
      if (normalAppearance instanceof PDFDict) {
        const state = annotation.lookupMaybe(PDFName.of("AS"), PDFName);
        normalAppearance = (state ? normalAppearance.get(state) : undefined) ?? normalAppearance.values()[0];
      }

      let appearanceRef: PDFRef | undefined;
      if (normalAppearance instanceof PDFRef) {
        appearanceRef = normalAppearance;
      } else if (normalAppearance instanceof PDFStream) {
        appearanceRef = doc.context.getObjectRef(normalAppearance) ?? doc.context.register(normalAppearance);
      }
      if (!appearanceRef) continue;

      const box = rectangle.asRectangle();
      const key = page.node.newXObject("FlatAnnot", appearanceRef);
      page.pushOperators(
        pushGraphicsState(),
        translate(box.x, box.y),
        drawObject(key),
        popGraphicsState(),
      );
      annots.remove(index);
      flattenedAnnotations++;
    }
  }

  const remainingAnnotations = doc
    .getPages()
    .reduce((total, page) => total + (page.node.Annots()?.size() ?? 0), 0);
  return {
    blob: await savePdf(doc),
    pageCount: doc.getPageCount(),
    flattenedFields,
    flattenedAnnotations,
    remainingAnnotations,
  };
}

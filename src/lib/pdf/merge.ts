import { createPdf, loadPdfLib, PdfLoadError, savePdf } from "./loadPdf";
import type { BasePdfOptions, PdfInput, PdfResult } from "./types";
import { throwIfAborted, yieldToMain } from "@/lib/utils";

export interface MergePdfOptions extends BasePdfOptions {
  /** Maximum size per input file in MB. Defaults to 50. */
  maxSizeMB?: number;
}

/**
 * Merge several PDFs into one, in the order given.
 * Throws a PdfLoadError (with the offending file name) if one of the inputs is unreadable.
 */
export async function mergePdfs(inputs: readonly PdfInput[], options: MergePdfOptions = {}): Promise<PdfResult> {
  const { onProgress, signal, maxSizeMB } = options;
  if (inputs.length < 2) {
    throw new Error("Select at least two PDF files to merge.");
  }

  const output = await createPdf();
  for (let i = 0; i < inputs.length; i++) {
    throwIfAborted(signal);
    const input = inputs[i];
    onProgress?.(Math.round((i / inputs.length) * 95), `Merging file ${i + 1} of ${inputs.length}`);

    let source;
    try {
      source = await loadPdfLib(input, { maxSizeMB });
    } catch (error) {
      if (error instanceof PdfLoadError && typeof File !== "undefined" && input instanceof File) {
        throw new PdfLoadError(error.code, `${input.name}: ${error.message}`, { cause: error });
      }
      throw error;
    }
    const copied = await output.copyPages(source, source.getPageIndices());
    for (const page of copied) output.addPage(page);
    await yieldToMain();
  }

  onProgress?.(97, "Saving merged PDF");
  const blob = await savePdf(output);
  onProgress?.(100, "Done");
  return { blob, pageCount: output.getPageCount() };
}

/**
 * Node-compatible mirror of src/lib/pdf/merge.ts for integration testing.
 * Uses the same pdf-lib flow as the browser tool.
 */
import { PDFDocument } from "pdf-lib";

async function readBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (Buffer.isBuffer(input)) return new Uint8Array(input);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (typeof Blob !== "undefined" && input instanceof Blob) {
    return new Uint8Array(await input.arrayBuffer());
  }
  throw new Error("Unsupported PDF input type.");
}

export async function mergePdfs(inputs, options = {}) {
  const { onProgress, signal } = options;
  if (inputs.length < 2) {
    throw new Error("Select at least two PDF files to merge.");
  }

  const output = await PDFDocument.create();
  for (let i = 0; i < inputs.length; i++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    onProgress?.(Math.round((i / inputs.length) * 95), `Merging file ${i + 1} of ${inputs.length}`);

    let source;
    try {
      source = await PDFDocument.load(await readBytes(inputs[i]), { ignoreEncryption: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`File ${i + 1}: ${message}`);
    }

    if (source.isEncrypted) {
      throw new Error(`File ${i + 1}: This PDF is encrypted and cannot be merged.`);
    }

    const copied = await output.copyPages(source, source.getPageIndices());
    for (const page of copied) output.addPage(page);
  }

  onProgress?.(97, "Saving merged PDF");
  const bytes = await output.save();
  onProgress?.(100, "Done");
  return {
    blob: new Blob([bytes], { type: "application/pdf" }),
    pageCount: output.getPageCount(),
  };
}

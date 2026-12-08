import type { DocxEngine, DocxEngineStatus } from "@/lib/pdf/wordToPdfTypes";
import { WORD_TO_PDF_LIMITATIONS, WORD_TO_PDF_NOTE } from "@/lib/pdf/wordToPdfTypes";
import { getBaseName } from "@/lib/utils";

export type { DocxEngine, DocxEngineStatus };
export { WORD_TO_PDF_LIMITATIONS, WORD_TO_PDF_NOTE };

export interface WordToPdfOptions {
  signal?: AbortSignal;
  onProgress?: (percent: number, message?: string) => void;
}

export interface WordToPdfFileResult {
  sourceName: string;
  filename: string;
  blob: Blob;
  engine: DocxEngine | string;
}

export interface WordToPdfBatchResult {
  /** One PDF per input when a single file was converted; otherwise the ZIP blob is in `archive`. */
  files: WordToPdfFileResult[];
  /** Present when multiple inputs were converted together. */
  archive?: { blob: Blob; filename: string };
  engine: DocxEngine | string;
  note: string;
}

/** Ask the API whether a genuine DOCX→PDF engine is online. */
export async function fetchWordToPdfStatus(signal?: AbortSignal): Promise<DocxEngineStatus> {
  const response = await fetch("/api/word-to-pdf/status", {
    method: "GET",
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    return {
      available: false,
      engine: null,
      detail: "Could not reach the conversion service status endpoint.",
    };
  }
  return (await response.json()) as DocxEngineStatus;
}

/**
 * Convert DOCX file(s) through the server LibreOffice/Gotenberg API.
 * Progress is staged on the client (upload → convert → download) because the engine itself is opaque.
 */
export async function wordToPdf(
  files: File | readonly File[],
  options: WordToPdfOptions = {},
): Promise<WordToPdfBatchResult> {
  const list = (Array.isArray(files) ? [...files] : [files as File]).filter(Boolean);
  if (list.length === 0) throw new Error("Select at least one .docx file.");

  const { signal, onProgress } = options;
  onProgress?.(5, "Checking conversion engine…");

  const status = await fetchWordToPdfStatus(signal);
  if (!status.available) {
    throw new Error(status.detail || "The Word to PDF engine is not available.");
  }

  onProgress?.(15, list.length === 1 ? `Uploading ${list[0].name}…` : `Uploading ${list.length} documents…`);

  const form = new FormData();
  for (const file of list) form.append("files", file, file.name);

  onProgress?.(35, "Rendering with LibreOffice…");

  const response = await fetch("/api/word-to-pdf", {
    method: "POST",
    body: form,
    signal,
  });

  if (!response.ok) {
    let message = `Conversion failed (HTTP ${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      /* keep default */
    }
    throw new Error(message);
  }

  onProgress?.(85, "Receiving PDF…");
  const engine = response.headers.get("X-Conversion-Engine") || status.engine || "libreoffice";
  const contentType = response.headers.get("Content-Type") || "";
  const blob = await response.blob();

  if (contentType.includes("application/zip") || list.length > 1) {
    onProgress?.(100, "Done");
    return {
      files: [],
      archive: { blob, filename: "word-to-pdf.zip" },
      engine,
      note: WORD_TO_PDF_NOTE,
    };
  }

  const disposition = response.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/i.exec(disposition);
  const filename = match?.[1] || `${getBaseName(list[0].name)}.pdf`;

  onProgress?.(100, "Done");
  return {
    files: [
      {
        sourceName: list[0].name,
        filename,
        blob,
        engine,
      },
    ],
    engine,
    note: WORD_TO_PDF_NOTE,
  };
}

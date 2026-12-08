import { PDFDocument, type PDFPage } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { bytesToBlob, DEFAULT_MAX_SIZE_MB, formatBytes, parsePageRanges } from "@/lib/utils";
import type { PageSelection, PdfInput } from "./types";

/* -------------------------------------------------------------------------- */
/* Errors                                                                     */
/* -------------------------------------------------------------------------- */

export type PdfLoadErrorCode =
  | "empty"
  | "too-large"
  | "not-a-pdf"
  | "corrupted"
  | "password-required"
  | "incorrect-password"
  | "encrypted"
  | "browser-only";

export class PdfLoadError extends Error {
  readonly code: PdfLoadErrorCode;
  constructor(code: PdfLoadErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "PdfLoadError";
    this.code = code;
  }
}

export function isPdfLoadError(error: unknown): error is PdfLoadError {
  return error instanceof PdfLoadError;
}

/** Turn any thrown value into a message that is safe to show to users. */
export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

/* -------------------------------------------------------------------------- */
/* Reading bytes                                                              */
/* -------------------------------------------------------------------------- */

export interface ReadPdfOptions {
  /** Maximum accepted size. Defaults to 50 MB. */
  maxSizeMB?: number;
  /** Skip the "%PDF-" header sanity check (used by internal callers). */
  skipHeaderCheck?: boolean;
}

export async function readBytes(input: PdfInput): Promise<Uint8Array> {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new Uint8Array(await input.arrayBuffer());
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d) {
      return true;
    }
  }
  return false;
}

/** Read and sanity-check PDF bytes (non-empty, within size limit, has a PDF header). */
export async function readPdfBytes(input: PdfInput, options: ReadPdfOptions = {}): Promise<Uint8Array> {
  const { maxSizeMB = DEFAULT_MAX_SIZE_MB, skipHeaderCheck = false } = options;
  const size = input instanceof Uint8Array || input instanceof ArrayBuffer ? input.byteLength : input.size;
  const name = typeof File !== "undefined" && input instanceof File ? `"${input.name}"` : "The file";

  if (size === 0) throw new PdfLoadError("empty", `${name} is empty.`);
  if (size > maxSizeMB * 1024 * 1024) {
    throw new PdfLoadError(
      "too-large",
      `${name} is ${formatBytes(size)}, which exceeds the ${maxSizeMB} MB limit.`,
    );
  }
  const bytes = await readBytes(input);
  if (!skipHeaderCheck && !hasPdfHeader(bytes)) {
    throw new PdfLoadError("not-a-pdf", `${name} does not look like a valid PDF document.`);
  }
  return bytes;
}

/* -------------------------------------------------------------------------- */
/* pdf-lib                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Load a PDF for editing with pdf-lib.
 *
 * pdf-lib cannot decrypt documents, so password-protected PDFs throw PdfLoadError("encrypted").
 */
export async function loadPdfLib(input: PdfInput, options: ReadPdfOptions = {}): Promise<PDFDocument> {
  const bytes = await readPdfBytes(input, options);
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (error) {
    const name = error instanceof Error ? error.constructor.name : "";
    const message = error instanceof Error ? error.message : String(error);
    if (name === "EncryptedPDFError" || /encrypted/i.test(message)) {
      throw new PdfLoadError(
        "encrypted",
        "This PDF is password-protected. Remove the password protection first, then try again.",
        { cause: error },
      );
    }
    throw new PdfLoadError(
      "corrupted",
      "This PDF could not be read. The file may be damaged or use an unsupported format.",
      { cause: error },
    );
  }
}

/** Serialize a pdf-lib document to a Blob. */
export async function savePdf(doc: PDFDocument, options: { useObjectStreams?: boolean } = {}): Promise<Blob> {
  const bytes = await doc.save({ useObjectStreams: options.useObjectStreams ?? true });
  return bytesToBlob(bytes, "application/pdf");
}

/** Create a new empty document with a neutral producer string. */
export async function createPdf(): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  doc.setProducer("Page Xo");
  doc.setCreator("Page Xo");
  return doc;
}

/**
 * Copy pages from `source` into `target` (without adding them) preserving the order of `indexes`.
 * Repeated indexes yield independent page objects (pdf-lib would otherwise return the same page
 * twice, so rotating one copy would rotate both).
 */
export async function copyPagesInOrder(
  target: PDFDocument,
  source: PDFDocument,
  indexes: readonly number[],
): Promise<PDFPage[]> {
  const unique = [...new Set(indexes)];
  const firstCopies = await target.copyPages(source, unique);
  const byIndex = new Map(unique.map((index, i) => [index, firstCopies[i]]));
  const used = new Set<number>();
  const result: PDFPage[] = [];
  for (const index of indexes) {
    if (!used.has(index)) {
      used.add(index);
      result.push(byIndex.get(index)!);
    } else {
      const [duplicate] = await target.copyPages(source, [index]);
      result.push(duplicate);
    }
  }
  return result;
}

/** Resolve a page selection (0-based indexes or a range string) against a page count. */
export function resolvePageSelection(selection: PageSelection, pageCount: number): number[] {
  const indexes = typeof selection === "string" ? parsePageRanges(selection, pageCount) : Array.from(selection);
  for (const index of indexes) {
    if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
      throw new RangeError(`Page ${index + 1} is out of range (this document has ${pageCount} pages).`);
    }
  }
  return indexes;
}

/* -------------------------------------------------------------------------- */
/* pdf.js                                                                     */
/* -------------------------------------------------------------------------- */

export type PdfJsModule = typeof import("pdfjs-dist");
export type { PDFDocumentProxy };

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Static asset URLs copied to /public by scripts/copy-pdfjs-assets.mjs. */
export const PDFJS_ASSETS = {
  worker: `${BASE_PATH}/pdf.worker.min.mjs`,
  cMaps: `${BASE_PATH}/pdfjs/cmaps/`,
  standardFonts: `${BASE_PATH}/pdfjs/standard_fonts/`,
  wasm: `${BASE_PATH}/pdfjs/wasm/`,
  icc: `${BASE_PATH}/pdfjs/iccs/`,
} as const;

let pdfjsPromise: Promise<PdfJsModule> | null = null;

/** Lazily import pdf.js in a window or Web Worker and configure its worker. */
export function getPdfJs(): Promise<PdfJsModule> {
  if (typeof self === "undefined") {
    return Promise.reject(new PdfLoadError("browser-only", "PDF rendering is only available in the browser."));
  }
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist")
      .then((pdfjs) => {
        // Nested pdf.js workers work from both window and dedicated compress workers.
        pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_ASSETS.worker;
        return pdfjs;
      })
      .catch((error) => {
        pdfjsPromise = null;
        throw error;
      });
  }
  return pdfjsPromise;
}

export interface LoadPdfJsOptions extends ReadPdfOptions {
  /** Password for encrypted documents. */
  password?: string;
}

/** PasswordResponses codes from pdf.js. */
const NEED_PASSWORD = 1;
const INCORRECT_PASSWORD = 2;

/**
 * Open a PDF for rendering / text extraction with pdf.js.
 * Supports password-protected PDFs when `password` is supplied.
 *
 * Remember to call `destroyPdfJs(doc)` when finished (or use `withPdfJs`).
 */
export async function loadPdfJs(input: PdfInput, options: LoadPdfJsOptions = {}): Promise<PDFDocumentProxy> {
  const bytes = await readPdfBytes(input, options);
  const pdfjs = await getPdfJs();

  // pdf.js transfers the buffer to its worker, so always give it a private copy.
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    password: options.password,
    cMapUrl: PDFJS_ASSETS.cMaps,
    cMapPacked: true,
    standardFontDataUrl: PDFJS_ASSETS.standardFonts,
    wasmUrl: PDFJS_ASSETS.wasm,
    iccUrl: PDFJS_ASSETS.icc,
  });

  try {
    return await task.promise;
  } catch (error) {
    void task.destroy().catch(() => undefined);
    const err = error as { name?: string; code?: number; message?: string };
    if (err?.name === "PasswordException") {
      if (err.code === INCORRECT_PASSWORD || (options.password && err.code !== NEED_PASSWORD)) {
        throw new PdfLoadError("incorrect-password", "The password is incorrect. Please try again.", { cause: error });
      }
      throw new PdfLoadError("password-required", "This PDF is password-protected. Enter the password to continue.", {
        cause: error,
      });
    }
    if (err?.name === "InvalidPDFException" || err?.name === "MissingPDFException" || err?.name === "FormatError") {
      throw new PdfLoadError(
        "corrupted",
        "This PDF is damaged or not a valid PDF file, so it could not be opened.",
        { cause: error },
      );
    }
    throw new PdfLoadError(
      "corrupted",
      `This PDF could not be opened${err?.message ? ` (${err.message})` : ""}.`,
      { cause: error },
    );
  }
}

/** Release a pdf.js document and its worker resources. Never throws. */
export async function destroyPdfJs(doc: PDFDocumentProxy): Promise<void> {
  try {
    await doc.loadingTask.destroy();
  } catch {
    /* already destroyed */
  }
}

/** Open a PDF with pdf.js, run `fn`, and always clean up. */
export async function withPdfJs<T>(
  input: PdfInput,
  options: LoadPdfJsOptions,
  fn: (doc: PDFDocumentProxy) => Promise<T>,
): Promise<T> {
  const doc = await loadPdfJs(input, options);
  try {
    return await fn(doc);
  } finally {
    await destroyPdfJs(doc);
  }
}

/* -------------------------------------------------------------------------- */
/* Convenience                                                                */
/* -------------------------------------------------------------------------- */

export interface PdfInfo {
  pageCount: number;
  /** Page sizes in PDF points (1/72 in) as displayed (rotation applied). */
  pageSizes: { width: number; height: number }[];
  title?: string;
  author?: string;
}

/** Read page count and page sizes. Uses pdf.js so password-protected PDFs work with `password`. */
export async function getPdfInfo(input: PdfInput, options: LoadPdfJsOptions = {}): Promise<PdfInfo> {
  return withPdfJs(input, options, async (doc) => {
    const pageSizes: PdfInfo["pageSizes"] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      pageSizes.push({ width, height });
      page.cleanup();
    }
    let title: string | undefined;
    let author: string | undefined;
    try {
      const meta = await doc.getMetadata();
      const info = meta.info as Record<string, unknown>;
      if (typeof info?.Title === "string") title = info.Title;
      if (typeof info?.Author === "string") author = info.Author;
    } catch {
      /* metadata is optional */
    }
    return { pageCount: doc.numPages, pageSizes, title, author };
  });
}

export async function getPdfPageCount(input: PdfInput, options: LoadPdfJsOptions = {}): Promise<number> {
  return withPdfJs(input, options, async (doc) => doc.numPages);
}

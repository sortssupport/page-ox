import { pdfToJpg, type JpgPage, type PdfToJpgOptions } from "./pdfToJpg";
import type { PdfToJpgWorkerRequest, PdfToJpgWorkerResponse } from "@/workers/pdfToJpg.worker";
import { bytesToBlob, isAbortError } from "@/lib/utils";
import type { PdfInput } from "./types";
import { PdfLoadError, readPdfBytes } from "./loadPdf";

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextId = 0;

function getWorker(): Worker | null {
  if (workerFailed || typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (workerInstance) return workerInstance;
  try {
    workerInstance = new Worker(new URL("../../workers/pdfToJpg.worker.ts", import.meta.url), {
      type: "module",
    });
    workerInstance.addEventListener("error", () => {
      workerFailed = true;
      workerInstance?.terminate();
      workerInstance = null;
    });
    return workerInstance;
  } catch {
    workerFailed = true;
    return null;
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function pagesOptionToIndexes(pages: PdfToJpgOptions["pages"]): number[] | undefined {
  if (pages === undefined) return undefined;
  if (typeof pages === "string") return undefined; // worker prefers resolved indexes; main path handles strings
  return Array.from(pages);
}

/**
 * Convert PDF pages to JPG, preferring a Web Worker so the UI stays responsive on large docs.
 * Falls back to the main thread if workers are unavailable or fail.
 */
export async function pdfToJpgResponsive(input: PdfInput, options: PdfToJpgOptions = {}): Promise<JpgPage[]> {
  const { onProgress, signal, quality, dpi, password, maxSizeMB, baseName, pages } = options;

  // Range strings are resolved on the main thread via pdfToJpg; only numeric selections go to the worker.
  const indexPages = pagesOptionToIndexes(pages);
  const worker = typeof pages === "string" ? null : getWorker();

  if (!worker) {
    return pdfToJpg(input, options);
  }

  const activeWorker: Worker = worker;
  const bytes = await readPdfBytes(input, { maxSizeMB });
  const id = `pdf-to-jpg-${++nextId}`;

  return new Promise<JpgPage[]>((resolve, reject) => {
    const onAbort = () => {
      const msg: PdfToJpgWorkerRequest = { type: "abort", id };
      activeWorker.postMessage(msg);
      cleanup();
      reject(new DOMException("The operation was cancelled.", "AbortError"));
    };

    const onMessage = (event: MessageEvent<PdfToJpgWorkerResponse>) => {
      const msg = event.data;
      if (msg.id !== id) return;
      if (msg.type === "progress") {
        onProgress?.(msg.percent, msg.message);
        return;
      }
      if (msg.type === "done") {
        cleanup();
        resolve(
          msg.pages.map((page) => ({
            pageNumber: page.pageNumber,
            filename: page.filename,
            blob: bytesToBlob(new Uint8Array(page.bytes), "image/jpeg"),
            width: page.width,
            height: page.height,
            dpi: page.dpi,
            quality: page.quality,
            scale: page.scale,
          })),
        );
        return;
      }
      if (msg.type === "error") {
        cleanup();
        if (msg.code === "password-required" || msg.code === "incorrect-password" || msg.code === "encrypted") {
          reject(new PdfLoadError(msg.code, msg.message));
          return;
        }
        if (msg.code === "corrupted" || msg.code === "not-a-pdf" || msg.code === "empty" || msg.code === "too-large") {
          reject(new PdfLoadError(msg.code, msg.message));
          return;
        }
        // Unknown worker failure — retry on the main thread.
        pdfToJpg(bytes, options).then(resolve).catch(reject);
      }
    };

    function cleanup() {
      activeWorker.removeEventListener("message", onMessage);
      signal?.removeEventListener("abort", onAbort);
    }

    activeWorker.addEventListener("message", onMessage);
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    const transfer = toArrayBuffer(bytes);
    const request: PdfToJpgWorkerRequest = {
      type: "convert",
      id,
      bytes: transfer,
      quality: quality ?? 0.85,
      dpi: dpi ?? 150,
      pages: indexPages,
      password,
      maxSizeMB,
      baseName,
    };
    try {
      activeWorker.postMessage(request, [transfer]);
    } catch (error) {
      cleanup();
      if (isAbortError(error)) {
        reject(error);
        return;
      }
      pdfToJpg(bytes, options).then(resolve).catch(reject);
    }
  });
}

import {
  compressPdf,
  type CompressionLevel,
  type CompressPdfOptions,
  type CompressResult,
} from "./compress";
import type { CompressWorkerRequest, CompressWorkerResponse } from "@/workers/compress.worker";
import { bytesToBlob, isAbortError } from "@/lib/utils";
import type { PdfInput } from "./types";
import { readPdfBytes } from "./loadPdf";

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextId = 0;

function getWorker(): Worker | null {
  if (workerFailed || typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (workerInstance) return workerInstance;
  try {
    workerInstance = new Worker(new URL("../../workers/compress.worker.ts", import.meta.url), {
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

/**
 * Run genuine PDF compression, preferring a Web Worker so the UI stays responsive.
 * Falls back to the main thread if workers are unavailable.
 */
export async function compressPdfResponsive(
  input: PdfInput,
  options: CompressPdfOptions = {},
): Promise<CompressResult> {
  const { onProgress, signal, level = "recommended", allowRasterize = true, password, maxSizeMB, preset } = options;

  const worker = getWorker();
  if (!worker) {
    return compressPdf(input, options);
  }

  // Capture a non-null local for closures.
  const activeWorker: Worker = worker;
  const bytes = await readPdfBytes(input, { maxSizeMB });
  const id = `compress-${++nextId}`;

  return new Promise<CompressResult>((resolve, reject) => {
    const onAbort = () => {
      const msg: CompressWorkerRequest = { type: "abort", id };
      activeWorker.postMessage(msg);
      cleanup();
      reject(new DOMException("The operation was cancelled.", "AbortError"));
    };

    const onMessage = (event: MessageEvent<CompressWorkerResponse>) => {
      const msg = event.data;
      if (msg.id !== id) return;
      if (msg.type === "progress") {
        onProgress?.(msg.percent, msg.message);
        return;
      }
      if (msg.type === "done") {
        cleanup();
        resolve({
          blob: bytesToBlob(new Uint8Array(msg.bytes), "application/pdf"),
          originalSize: msg.originalSize,
          compressedSize: msg.compressedSize,
          percentReduced: msg.percentReduced,
          method: msg.method,
          note: msg.note,
          pageCount: msg.pageCount,
        });
        return;
      }
      if (msg.type === "error") {
        cleanup();
        if (!msg.code) {
          compressPdf(bytes, { ...options, level, allowRasterize, password, maxSizeMB, preset })
            .then(resolve)
            .catch(reject);
          return;
        }
        reject(Object.assign(new Error(msg.message), { code: msg.code }));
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
    const request: CompressWorkerRequest = {
      type: "compress",
      id,
      bytes: transfer,
      level: level as CompressionLevel,
      allowRasterize,
      preset,
      password,
      maxSizeMB,
    };
    try {
      activeWorker.postMessage(request, [transfer]);
    } catch (error) {
      cleanup();
      if (isAbortError(error)) {
        reject(error);
        return;
      }
      compressPdf(bytes, options).then(resolve).catch(reject);
    }
  });
}

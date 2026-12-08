/// <reference lib="webworker" />

/**
 * Dedicated worker for PDF compression so the UI thread stays responsive.
 * Uses the same compressPdf implementation (OffscreenCanvas + pdf.js + pdf-lib).
 */
import {
  compressPdf,
  type CompressionLevel,
  type CompressionPreset,
  type CompressResult,
} from "@/lib/pdf/compress";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { isAbortError } from "@/lib/utils";

export type CompressWorkerRequest =
  | {
      type: "compress";
      id: string;
      bytes: ArrayBuffer;
      level: CompressionLevel;
      allowRasterize: boolean;
      preset?: Partial<CompressionPreset>;
      password?: string;
      maxSizeMB?: number;
    }
  | { type: "abort"; id: string };

export type CompressWorkerResponse =
  | { type: "progress"; id: string; percent: number; message?: string }
  | {
      type: "done";
      id: string;
      originalSize: number;
      compressedSize: number;
      percentReduced: number;
      method: CompressResult["method"];
      note?: string;
      pageCount: number;
      bytes: ArrayBuffer;
    }
  | { type: "error"; id: string; message: string; code?: string };

const controllers = new Map<string, AbortController>();

async function handleCompress(msg: Extract<CompressWorkerRequest, { type: "compress" }>) {
  const controller = new AbortController();
  controllers.set(msg.id, controller);
  try {
    const result = await compressPdf(new Uint8Array(msg.bytes), {
      level: msg.level,
      preset: msg.preset,
      allowRasterize: msg.allowRasterize,
      password: msg.password,
      maxSizeMB: msg.maxSizeMB,
      signal: controller.signal,
      onProgress: (percent, message) => {
        const response: CompressWorkerResponse = { type: "progress", id: msg.id, percent, message };
        self.postMessage(response);
      },
    });
    const buffer = await result.blob.arrayBuffer();
    const response: CompressWorkerResponse = {
      type: "done",
      id: msg.id,
      originalSize: result.originalSize,
      compressedSize: result.compressedSize,
      percentReduced: result.percentReduced,
      method: result.method,
      note: result.note,
      pageCount: result.pageCount,
      bytes: buffer,
    };
    self.postMessage(response, [buffer]);
  } catch (error) {
    if (isAbortError(error) || controller.signal.aborted) return;
    const response: CompressWorkerResponse = {
      type: "error",
      id: msg.id,
      message: getErrorMessage(error),
      code: isPdfLoadError(error) ? error.code : undefined,
    };
    self.postMessage(response);
  } finally {
    controllers.delete(msg.id);
  }
}

self.onmessage = (event: MessageEvent<CompressWorkerRequest>) => {
  const msg = event.data;
  if (msg.type === "abort") {
    controllers.get(msg.id)?.abort();
    controllers.delete(msg.id);
    return;
  }
  if (msg.type === "compress") {
    void handleCompress(msg);
  }
};

export {};

/// <reference lib="webworker" />

/**
 * Dedicated worker for PDF → JPG conversion so large documents stay responsive.
 * Uses PDF.js + OffscreenCanvas via the shared pdfToJpg implementation.
 */
import { pdfToJpg } from "@/lib/pdf/pdfToJpg";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { isAbortError } from "@/lib/utils";

export type PdfToJpgWorkerRequest =
  | {
      type: "convert";
      id: string;
      bytes: ArrayBuffer;
      quality: number;
      dpi: number;
      pages?: number[];
      password?: string;
      maxSizeMB?: number;
      baseName?: string;
    }
  | { type: "abort"; id: string };

export type PdfToJpgWorkerPage = {
  pageNumber: number;
  filename: string;
  width: number;
  height: number;
  dpi: number;
  quality: number;
  scale: number;
  bytes: ArrayBuffer;
};

export type PdfToJpgWorkerResponse =
  | { type: "progress"; id: string; percent: number; message?: string }
  | { type: "done"; id: string; pages: PdfToJpgWorkerPage[] }
  | { type: "error"; id: string; message: string; code?: string };

const controllers = new Map<string, AbortController>();

async function handleConvert(msg: Extract<PdfToJpgWorkerRequest, { type: "convert" }>) {
  const controller = new AbortController();
  controllers.set(msg.id, controller);
  try {
    const result = await pdfToJpg(new Uint8Array(msg.bytes), {
      quality: msg.quality,
      dpi: msg.dpi,
      pages: msg.pages,
      password: msg.password,
      maxSizeMB: msg.maxSizeMB,
      baseName: msg.baseName,
      signal: controller.signal,
      onProgress: (percent, message) => {
        const response: PdfToJpgWorkerResponse = { type: "progress", id: msg.id, percent, message };
        self.postMessage(response);
      },
    });

    const pages: PdfToJpgWorkerPage[] = [];
    const transfers: ArrayBuffer[] = [];
    for (const page of result) {
      const buffer = await page.blob.arrayBuffer();
      pages.push({
        pageNumber: page.pageNumber,
        filename: page.filename,
        width: page.width,
        height: page.height,
        dpi: page.dpi,
        quality: page.quality,
        scale: page.scale,
        bytes: buffer,
      });
      transfers.push(buffer);
    }

    const response: PdfToJpgWorkerResponse = { type: "done", id: msg.id, pages };
    self.postMessage(response, transfers);
  } catch (error) {
    if (isAbortError(error) || controller.signal.aborted) return;
    const response: PdfToJpgWorkerResponse = {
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

self.onmessage = (event: MessageEvent<PdfToJpgWorkerRequest>) => {
  const msg = event.data;
  if (msg.type === "abort") {
    controllers.get(msg.id)?.abort();
    controllers.delete(msg.id);
    return;
  }
  if (msg.type === "convert") {
    void handleConvert(msg);
  }
};

export {};

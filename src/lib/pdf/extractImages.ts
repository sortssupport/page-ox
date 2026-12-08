import type { PDFPageProxy } from "pdfjs-dist";
import { destroyPdfJs, getPdfJs, loadPdfJs } from "./loadPdf";
import { canvasToBlob, releaseCanvas } from "./preview";
import type { BasePdfOptions, PdfInput } from "./types";
import { bytesToBlob, getBaseName, throwIfAborted, yieldToMain } from "@/lib/utils";

export type ExtractedImageFormat = "jpg" | "png";

export interface ExtractedPdfImage {
  pageNumber: number;
  imageNumber: number;
  filename: string;
  blob: Blob;
  width: number;
  height: number;
  format: ExtractedImageFormat;
}

export interface ExtractImagesOptions extends BasePdfOptions {
  password?: string;
  baseName?: string;
  maxSizeMB?: number;
}

interface PdfImageObject {
  width?: number;
  height?: number;
  data?: Uint8Array | Uint8ClampedArray | null;
  bitmap?: ImageBitmap;
  kind?: number;
}

function isJpeg(data: Uint8Array | Uint8ClampedArray): boolean {
  return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
}

function isPng(data: Uint8Array | Uint8ClampedArray): boolean {
  return (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  );
}

function getPdfObject(page: PDFPageProxy, objectId: string): Promise<unknown> {
  const store = objectId.startsWith("g_") ? page.commonObjs : page.objs;
  return new Promise((resolve, reject) => {
    try {
      store.get(objectId, (value: unknown) => {
        if (value == null) reject(new Error(`Missing PDF image object ${objectId}.`));
        else resolve(value);
      });
    } catch (error) {
      reject(error);
    }
  });
}

function rawPixelsToRgba(
  data: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  kind?: number,
): Uint8ClampedArray | null {
  const pixels = width * height;
  const output = new Uint8ClampedArray(pixels * 4);
  if (data.length >= pixels * 4 || kind === 3) {
    output.set(data.subarray(0, pixels * 4));
    return output;
  }
  if (data.length >= pixels * 3 || kind === 2) {
    for (let pixel = 0, source = 0; pixel < pixels; pixel++, source += 3) {
      const target = pixel * 4;
      output[target] = data[source] ?? 0;
      output[target + 1] = data[source + 1] ?? 0;
      output[target + 2] = data[source + 2] ?? 0;
      output[target + 3] = 255;
    }
    return output;
  }
  if (data.length >= pixels) {
    for (let pixel = 0; pixel < pixels; pixel++) {
      const target = pixel * 4;
      const value = data[pixel] ?? 0;
      output[target] = value;
      output[target + 1] = value;
      output[target + 2] = value;
      output[target + 3] = 255;
    }
    return output;
  }
  return null;
}

async function encodeImageObject(value: unknown): Promise<{
  blob: Blob;
  width: number;
  height: number;
  format: ExtractedImageFormat;
} | null> {
  if (!value || typeof value !== "object") return null;
  const image = value as PdfImageObject;
  const width = image.width ?? image.bitmap?.width ?? 0;
  const height = image.height ?? image.bitmap?.height ?? 0;
  if (!width || !height || width * height > 25_000_000) return null;

  if (image.data && isJpeg(image.data)) {
    return { blob: bytesToBlob(new Uint8Array(image.data), "image/jpeg"), width, height, format: "jpg" };
  }
  if (image.data && isPng(image.data)) {
    return { blob: bytesToBlob(new Uint8Array(image.data), "image/png"), width, height, format: "png" };
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  try {
    if (image.bitmap) {
      context.drawImage(image.bitmap, 0, 0);
    } else if (image.data) {
      const rgba = rawPixelsToRgba(image.data, width, height, image.kind);
      if (!rgba) return null;
      const pixels = new Uint8ClampedArray(rgba.length);
      pixels.set(rgba);
      context.putImageData(new ImageData(pixels, width, height), 0, 0);
    } else {
      return null;
    }
    return { blob: await canvasToBlob(canvas, "image/png"), width, height, format: "png" };
  } finally {
    releaseCanvas(canvas);
  }
}

/** Extract decoded raster XObjects from every page of a PDF. */
export async function extractImagesFromPdf(
  input: PdfInput,
  options: ExtractImagesOptions = {},
): Promise<ExtractedPdfImage[]> {
  const { signal, onProgress, password, maxSizeMB } = options;
  const baseName =
    options.baseName ?? (typeof File !== "undefined" && input instanceof File ? getBaseName(input.name) : "document");
  const pdfjs = await getPdfJs();
  const doc = await loadPdfJs(input, { password, maxSizeMB });
  const results: ExtractedPdfImage[] = [];

  try {
    const operations = pdfjs.OPS as unknown as Record<string, number>;
    const paintOps = new Set(
      [operations.paintImageXObject, operations.paintJpegXObject].filter(
        (operation): operation is number => typeof operation === "number",
      ),
    );

    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      throwIfAborted(signal);
      onProgress?.(
        Math.round(((pageNumber - 1) / doc.numPages) * 100),
        `Scanning page ${pageNumber} of ${doc.numPages}`,
      );
      const page = await doc.getPage(pageNumber);
      try {
        const operatorList = await page.getOperatorList();
        const seen = new Set<string>();
        for (let index = 0; index < operatorList.fnArray.length; index++) {
          throwIfAborted(signal);
          if (!paintOps.has(operatorList.fnArray[index])) continue;
          const args = operatorList.argsArray[index] as unknown[];
          const objectId = typeof args?.[0] === "string" ? args[0] : null;
          if (!objectId || seen.has(objectId)) continue;
          seen.add(objectId);
          try {
            const encoded = await encodeImageObject(await getPdfObject(page, objectId));
            if (!encoded) continue;
            const imageNumber = results.length + 1;
            results.push({
              pageNumber,
              imageNumber,
              filename: `${baseName}_image_${String(imageNumber).padStart(3, "0")}_page_${pageNumber}.${encoded.format}`,
              ...encoded,
            });
          } catch {
            // Some PDF image encodings are intentionally unsupported by pdf.js's public object API.
          }
        }
      } finally {
        page.cleanup();
      }
      await yieldToMain();
    }
    onProgress?.(100, `Extracted ${results.length} ${results.length === 1 ? "image" : "images"}`);
    return results;
  } finally {
    await destroyPdfJs(doc);
  }
}

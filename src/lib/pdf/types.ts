import type { ProgressCallback } from "@/lib/utils";

/** Anything we can read PDF bytes from. */
export type PdfInput = File | Blob | ArrayBuffer | Uint8Array;

/** Page rotation in degrees (clockwise). */
export type RotationAngle = 0 | 90 | 180 | 270;

/**
 * A selection of pages: either an array of 0-based page indexes, or a user range string
 * such as "1-3, 5, 8-" (1-based, see parsePageRanges).
 */
export type PageSelection = readonly number[] | string;

/** Options shared by most operations. */
export interface BasePdfOptions {
  onProgress?: ProgressCallback;
  signal?: AbortSignal;
}

/** Common result of single-output operations that can report page counts. */
export interface PdfResult {
  blob: Blob;
  pageCount: number;
}

export type { ProgressCallback };

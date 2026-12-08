"use client";

import { useEffect, useRef, useState } from "react";
import { destroyPdfJs, getErrorMessage, loadPdfJs } from "@/lib/pdf/loadPdf";
import { renderPageThumbnail, revokeThumbnails, type PageThumbnail } from "@/lib/pdf/preview";
import { isAbortError, yieldToMain } from "@/lib/utils";

interface ThumbState {
  source: File | Blob;
  thumbs: Map<number, PageThumbnail>;
  total: number | null;
  error: string | null;
  done: boolean;
}

export interface PdfThumbnailsOptions {
  /** Thumbnail width in CSS px. Default 160. */
  width?: number;
  /** Maximum number of pages to render thumbnails for. Default 200. */
  maxPages?: number;
  password?: string;
  onPageCount?: (count: number) => void;
  onError?: (error: unknown) => void;
}

export interface PdfThumbnails {
  /** Object URL of the thumbnail for a 0-based page, if rendered yet. */
  urlFor: (pageIndex: number) => string | undefined;
  total: number | null;
  error: string | null;
  loading: boolean;
}

/**
 * Progressively render thumbnails of every page of a PDF (for page-organizing UIs).
 * Object URLs are revoked when the file changes or the component unmounts.
 */
export function usePdfThumbnails(file: File | Blob | null, options: PdfThumbnailsOptions = {}): PdfThumbnails {
  const { width = 160, maxPages = 200, password } = options;
  const [state, setState] = useState<ThumbState | null>(null);
  const callbacks = useRef({ onPageCount: options.onPageCount, onError: options.onError });
  useEffect(() => {
    callbacks.current = { onPageCount: options.onPageCount, onError: options.onError };
  });

  useEffect(() => {
    if (!file) return;
    const controller = new AbortController();
    const created: PageThumbnail[] = [];

    async function run(source: File | Blob) {
      let doc;
      try {
        doc = await loadPdfJs(source, { password });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ source, thumbs: new Map(), total: null, error: getErrorMessage(error), done: true });
        callbacks.current.onError?.(error);
        return;
      }
      try {
        const total = doc.numPages;
        const count = Math.min(total, maxPages);
        if (controller.signal.aborted) return;
        callbacks.current.onPageCount?.(total);
        setState({ source, thumbs: new Map(), total, error: null, done: false });
        for (let i = 0; i < count; i++) {
          if (controller.signal.aborted) return;
          const thumb = await renderPageThumbnail(doc, i, { width });
          created.push(thumb);
          if (controller.signal.aborted) return;
          setState((prev) => {
            if (!prev || prev.source !== source) return prev;
            const next = new Map(prev.thumbs);
            next.set(i, thumb);
            return { ...prev, thumbs: next };
          });
          await yieldToMain();
        }
        setState((prev) => (prev && prev.source === source ? { ...prev, done: true } : prev));
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return;
        setState((prev) => ({
          source,
          thumbs: prev?.source === source ? prev.thumbs : new Map(),
          total: prev?.total ?? null,
          error: getErrorMessage(error, "Could not render page previews for this PDF."),
          done: true,
        }));
        callbacks.current.onError?.(error);
      } finally {
        await destroyPdfJs(doc);
      }
    }

    void run(file);
    return () => {
      controller.abort();
      revokeThumbnails(created);
    };
  }, [file, width, maxPages, password]);

  const current = file && state && state.source === file ? state : null;
  return {
    urlFor: (pageIndex) => current?.thumbs.get(pageIndex)?.url,
    total: current?.total ?? null,
    error: current?.error ?? null,
    loading: !!file && (!current || !current.done),
  };
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { destroyPdfJs, getErrorMessage, loadPdfJs, type LoadPdfJsOptions } from "@/lib/pdf/loadPdf";
import { renderPageThumbnail, revokeThumbnails, type PageThumbnail } from "@/lib/pdf/preview";
import { cn, isAbortError, yieldToMain } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";

interface PdfPreviewProps {
  file: File | Blob;
  /** Limit how many thumbnails are rendered (large documents). Default 60. */
  maxPages?: number;
  /** Thumbnail render width in CSS px. Default 180. */
  thumbnailWidth?: number;
  /** Password for encrypted PDFs. */
  password?: string;
  /** 0-based page indexes that are currently selected (enables selection mode with onTogglePage). */
  selectedPages?: readonly number[];
  onTogglePage?: (pageIndex: number) => void;
  /** Reports the total number of pages once the document is open. */
  onPageCount?: (count: number) => void;
  /** Reports a load failure message (e.g. password required). */
  onError?: (error: unknown) => void;
  className?: string;
}

interface PreviewState {
  source: File | Blob;
  thumbs: PageThumbnail[];
  total: number | null;
  error: string | null;
  done: boolean;
}

export function PdfPreview({
  file,
  maxPages = 60,
  thumbnailWidth = 180,
  password,
  selectedPages,
  onTogglePage,
  onPageCount,
  onError,
  className,
}: PdfPreviewProps) {
  const [state, setState] = useState<PreviewState | null>(null);
  const callbacks = useRef({ onPageCount, onError });
  useEffect(() => {
    callbacks.current = { onPageCount, onError };
  });

  useEffect(() => {
    const controller = new AbortController();
    const created: PageThumbnail[] = [];
    const options: LoadPdfJsOptions = { password };

    async function run() {
      let doc;
      try {
        doc = await loadPdfJs(file, options);
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ source: file, thumbs: [], total: null, error: getErrorMessage(error), done: true });
        callbacks.current.onError?.(error);
        return;
      }
      try {
        const total = doc.numPages;
        const count = Math.min(total, maxPages);
        callbacks.current.onPageCount?.(total);
        setState({ source: file, thumbs: [], total, error: null, done: false });
        for (let i = 0; i < count; i++) {
          if (controller.signal.aborted) return;
          const thumb = await renderPageThumbnail(doc, i, { width: thumbnailWidth });
          created.push(thumb);
          if (controller.signal.aborted) {
            revokeThumbnails([thumb]);
            return;
          }
          setState((prev) =>
            prev && prev.source === file ? { ...prev, thumbs: [...prev.thumbs, thumb] } : prev,
          );
          await yieldToMain();
        }
        setState((prev) => (prev && prev.source === file ? { ...prev, done: true } : prev));
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return;
        setState((prev) => ({
          source: file,
          thumbs: prev?.source === file ? prev.thumbs : [],
          total: prev?.total ?? null,
          error: getErrorMessage(error, "Could not render a preview of this PDF."),
          done: true,
        }));
        callbacks.current.onError?.(error);
      } finally {
        await destroyPdfJs(doc);
      }
    }

    void run();
    return () => {
      controller.abort();
      revokeThumbnails(created);
    };
  }, [file, maxPages, thumbnailWidth, password]);

  const current = state && state.source === file ? state : null;
  const loading = !current || (!current.done && current.thumbs.length === 0);
  const selectable = !!onTogglePage;
  const selected = new Set(selectedPages ?? []);

  if (current?.error && current.thumbs.length === 0) {
    return (
      <Alert variant="warning" title="Preview unavailable" className={className}>
        {current.error}
      </Alert>
    );
  }

  const placeholderCount = loading ? Math.min(current?.total ?? 4, 8) : 0;

  return (
    <div className={className}>
      {current?.total != null && (
        <p className="mb-3 text-sm text-muted" aria-live="polite">
          {current.total} {current.total === 1 ? "page" : "pages"}
          {current.total > maxPages && ` (showing first ${maxPages})`}
        </p>
      )}
      <ul
        aria-label="PDF page previews"
        aria-busy={!current?.done}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
      >
        {current?.thumbs.map((thumb) => {
          const isSelected = selected.has(thumb.pageIndex);
          const content = (
            <>
              <span className="relative block overflow-hidden rounded-lg border border-border bg-white shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob: URL thumbnails */}
                <img
                  src={thumb.url}
                  alt={`Page ${thumb.pageIndex + 1}`}
                  width={thumb.width}
                  height={thumb.height}
                  className="block h-auto w-full"
                  draggable={false}
                />
                {selectable && isSelected && (
                  <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-blue text-white shadow-soft">
                    <Check className="size-4" aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="mt-1.5 block text-center text-xs font-medium text-muted">{thumb.pageIndex + 1}</span>
            </>
          );
          return (
            <li key={thumb.pageIndex} className="animate-fade-in">
              {selectable ? (
                <button
                  type="button"
                  onClick={() => onTogglePage(thumb.pageIndex)}
                  aria-pressed={isSelected}
                  aria-label={`Page ${thumb.pageIndex + 1}${isSelected ? ", selected" : ""}`}
                  className={cn(
                    "block w-full rounded-xl p-1 transition-all duration-200",
                    isSelected ? "bg-blue-soft ring-2 ring-blue" : "hover:bg-surface-strong",
                  )}
                >
                  {content}
                </button>
              ) : (
                <div className="p-1">{content}</div>
              )}
            </li>
          );
        })}
        {Array.from({ length: placeholderCount }, (_, i) => (
          <li key={`ph-${i}`} aria-hidden="true" className="p-1">
            <div className="aspect-[3/4] w-full animate-pulse rounded-lg bg-surface-strong" />
          </li>
        ))}
      </ul>
      {current?.error && (
        <Alert variant="warning" className="mt-3">
          {current.error}
        </Alert>
      )}
    </div>
  );
}

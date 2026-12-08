"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, FileText, GripVertical, Loader2, Trash2 } from "lucide-react";
import { destroyPdfJs, getErrorMessage, isPdfLoadError, loadPdfJs } from "@/lib/pdf/loadPdf";
import { moveItem } from "@/lib/pdf/reorder";
import { renderPageThumbnail, revokeThumbnails, type PageThumbnail } from "@/lib/pdf/preview";
import { cn, formatBytes } from "@/lib/utils";

export interface MergeDocMeta {
  pageCount: number | null;
  thumbUrl: string | null;
  error: string | null;
  loading: boolean;
}

interface MergeDocumentListProps {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  onMetaChange?: (meta: Record<string, MergeDocMeta>) => void;
}

export function mergeFileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function DocCard({
  file,
  index,
  total,
  disabled,
  onRemove,
  onMove,
  onMeta,
}: {
  file: File;
  index: number;
  total: number;
  disabled?: boolean;
  onRemove: () => void;
  onMove: (delta: number) => void;
  onMeta: (meta: MergeDocMeta) => void;
}) {
  const [meta, setMeta] = useState<MergeDocMeta>({
    pageCount: null,
    thumbUrl: null,
    error: null,
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    const created: PageThumbnail[] = [];

    async function load() {
      const loading: MergeDocMeta = { pageCount: null, thumbUrl: null, error: null, loading: true };
      setMeta(loading);
      onMeta(loading);
      try {
        const doc = await loadPdfJs(file);
        try {
          if (cancelled) return;
          const pageCount = doc.numPages;
          const thumb = await renderPageThumbnail(doc, 0, { width: 120 });
          created.push(thumb);
          if (cancelled) {
            revokeThumbnails(created);
            return;
          }
          const next: MergeDocMeta = {
            pageCount,
            thumbUrl: thumb.url,
            error: null,
            loading: false,
          };
          setMeta(next);
          onMeta(next);
        } finally {
          await destroyPdfJs(doc);
        }
      } catch (error) {
        if (cancelled) return;
        let message = getErrorMessage(error, "Could not read this PDF.");
        if (isPdfLoadError(error)) {
          if (error.code === "password-required" || error.code === "encrypted") {
            message = "This PDF is password-protected and cannot be merged.";
          } else if (error.code === "corrupted" || error.code === "not-a-pdf") {
            message = "This file is corrupted or not a valid PDF.";
          }
        }
        const next: MergeDocMeta = { pageCount: null, thumbUrl: null, error: message, loading: false };
        setMeta(next);
        onMeta(next);
      }
    }

    void load();
    return () => {
      cancelled = true;
      revokeThumbnails(created);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.name, file.size, file.lastModified]);

  return (
    <div
      className={cn(
        "group flex gap-3 rounded-2xl border bg-white p-3 shadow-soft transition-all duration-200 sm:gap-4 sm:p-4",
        meta.error ? "border-error/40 bg-error-soft/40" : "border-border hover:border-blue/30 hover:shadow-lift",
      )}
    >
      <div
        className={cn("mt-1 hidden shrink-0 text-muted sm:block", !disabled && "cursor-grab active:cursor-grabbing")}
        aria-hidden="true"
        title="Drag to reorder"
      >
        <GripVertical className="size-5" />
      </div>

      <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface sm:h-24 sm:w-16">
        {meta.loading && (
          <span className="absolute inset-0 flex items-center justify-center text-muted">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          </span>
        )}
        {!meta.loading && meta.thumbUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={meta.thumbUrl} alt="" className="h-full w-full object-cover object-top" />
        )}
        {!meta.loading && !meta.thumbUrl && (
          <span className="absolute inset-0 flex items-center justify-center text-blue">
            <FileText className="size-6" aria-hidden="true" />
          </span>
        )}
        <span className="absolute top-1 left-1 rounded-md bg-navy/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
          {index + 1}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-navy sm:text-base" title={file.name}>
          {file.name}
        </p>
        <p className="mt-1 text-xs text-muted sm:text-sm">
          {formatBytes(file.size)}
          {meta.pageCount != null && (
            <>
              {" · "}
              <span className="font-medium text-navy-soft">
                {meta.pageCount} {meta.pageCount === 1 ? "page" : "pages"}
              </span>
            </>
          )}
          {meta.loading && <span className="ml-1 text-muted">· reading…</span>}
        </p>
        {meta.error && (
          <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-error">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{meta.error}</span>
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-center gap-0.5 sm:flex-row sm:gap-1">
        <button
          type="button"
          onClick={() => onMove(-1)}
          disabled={disabled || index === 0}
          aria-label={`Move ${file.name} up`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-strong hover:text-navy disabled:opacity-30"
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onMove(1)}
          disabled={disabled || index === total - 1}
          aria-label={`Move ${file.name} down`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-strong hover:text-navy disabled:opacity-30"
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove ${file.name}`}
          className="rounded-lg p-2 text-muted transition-colors hover:bg-error-soft hover:text-error disabled:opacity-40"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** Premium reorderable PDF document cards with page counts and first-page previews. */
export function MergeDocumentList({ files, onChange, disabled, onMetaChange }: MergeDocumentListProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [metaMap, setMetaMap] = useState<Record<string, MergeDocMeta>>({});

  function setFileMeta(key: string, meta: MergeDocMeta) {
    setMetaMap((prev) => {
      const next = { ...prev, [key]: meta };
      onMetaChange?.(next);
      return next;
    });
  }

  useEffect(() => {
    const keys = new Set(files.map(mergeFileKey));
    setMetaMap((prev) => {
      const next: Record<string, MergeDocMeta> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (keys.has(k)) next[k] = v;
      }
      onMetaChange?.(next);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= files.length) return;
    onChange(moveItem(files, from, to));
  }

  if (files.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Documents ({files.length})</h2>
        <p className="text-xs text-muted sm:text-sm">Drag cards or use arrows to set merge order</p>
      </div>

      <ul aria-label="PDFs to merge" className="space-y-3">
        {files.map((file, index) => {
          const key = mergeFileKey(file);
          return (
            <li
              key={`${key}-${index}`}
              draggable={!disabled}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", String(index));
                setDragIndex(index);
              }}
              onDragOver={(event) => {
                if (dragIndex === null) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                if (overIndex !== index) setOverIndex(index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragIndex !== null && dragIndex !== index) move(dragIndex, index);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={cn(
                "animate-fade-in rounded-2xl transition-all duration-150",
                !disabled && "cursor-grab active:cursor-grabbing",
                dragIndex === index && "opacity-40",
                overIndex === index && dragIndex !== null && dragIndex !== index && "ring-2 ring-blue ring-offset-2",
              )}
            >
              <DocCard
                file={file}
                index={index}
                total={files.length}
                disabled={disabled}
                onRemove={() => onChange(files.filter((_, i) => i !== index))}
                onMove={(delta) => move(index, index + delta)}
                onMeta={(meta) => setFileMeta(key, meta)}
              />
            </li>
          );
        })}
      </ul>

      {Object.values(metaMap).some((m) => m.error) && (
        <p className="text-sm text-error">
          Remove the highlighted documents before merging. Encrypted or corrupted PDFs cannot be combined.
        </p>
      )}
    </div>
  );
}

export function sumPageCounts(meta: Record<string, MergeDocMeta>, files: File[]): number {
  return files.reduce((sum, file) => sum + (meta[mergeFileKey(file)]?.pageCount ?? 0), 0);
}

export function hasDocErrors(meta: Record<string, MergeDocMeta>, files: File[]): boolean {
  return files.some((file) => Boolean(meta[mergeFileKey(file)]?.error));
}

export function docsStillLoading(meta: Record<string, MergeDocMeta>, files: File[]): boolean {
  return files.some((file) => {
    const m = meta[mergeFileKey(file)];
    return !m || m.loading;
  });
}

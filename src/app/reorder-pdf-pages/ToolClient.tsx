"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUpToLine,
  GripVertical,
  RotateCcw,
} from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { moveItem, reorderPages } from "@/lib/pdf/reorder";
import type { PdfResult } from "@/lib/pdf/types";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { usePdfThumbnails } from "@/hooks/usePdfThumbnails";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageTile, TileButton } from "@/components/tools/PageTile";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { SortableGrid } from "@/components/tools/SortableGrid";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("reorder-pdf-pages")!;

/** Max pages with live thumbnails — later pages stay movable as placeholders. */
const THUMB_LIMIT = 200;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  /** order[k] = 0-based source page shown at position k. */
  const [order, setOrder] = useState<number[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;

  const thumbs = usePdfThumbnails(file && !loadError ? file : null, {
    width: 150,
    maxPages: THUMB_LIMIT,
    onPageCount: (count) => {
      setOrder(Array.from({ length: count }, (_, i) => i));
      setSelectedIndex(null);
    },
    onError: (error) => {
      if (isPdfLoadError(error)) {
        if (error.code === "password-required" || error.code === "encrypted") {
          setLoadError("This PDF is password-protected. Remove the password, then upload it again.");
          return;
        }
        if (error.code === "corrupted" || error.code === "not-a-pdf") {
          setLoadError("This file is corrupted or not a valid PDF.");
          return;
        }
      }
      setLoadError(getErrorMessage(error, "Could not open this PDF."));
    },
  });

  const unchanged = useMemo(() => order.every((page, index) => page === index), [order]);
  const items = useMemo(
    () => order.map((pageIndex, position) => ({ id: `src-${pageIndex}-at-${position}`, pageIndex })),
    [order],
  );

  const sequenceLabel = useMemo(() => {
    if (order.length === 0) return "";
    const preview = order.slice(0, 24).map((p) => p + 1);
    const suffix = order.length > 24 ? ` … (+${order.length - 24})` : "";
    return preview.join(" → ") + suffix;
  }, [order]);

  function updateFiles(next: File[]) {
    setFiles(next);
    setOrder([]);
    setSelectedIndex(null);
    setLoadError(null);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  function move(from: number, to: number) {
    setOrder((current) => moveItem(current, from, to));
    setSelectedIndex(to);
  }

  function moveSelected(to: "left" | "right" | "start" | "end") {
    if (selectedIndex === null) return;
    if (to === "left") move(selectedIndex, Math.max(0, selectedIndex - 1));
    else if (to === "right") move(selectedIndex, Math.min(order.length - 1, selectedIndex + 1));
    else if (to === "start") move(selectedIndex, 0);
    else move(selectedIndex, order.length - 1);
  }

  function resetOrder() {
    setOrder(Array.from({ length: order.length }, (_, i) => i));
    setSelectedIndex(null);
  }

  async function handleSave() {
    if (!file || unchanged) return;
    const output = await proc.run(async () => {
      proc.setProgress(20, "Rearranging pages…");
      const reordered = await reorderPages(file, order);
      proc.setProgress(90, "Saving PDF…");
      return reordered;
    });
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setOrder([]);
    setSelectedIndex(null);
    setResult(null);
    setLoadError(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Reorder PDF Pages"
          intro="Rearrange PDF pages with a thumbnail grid. Drag on desktop, touch-drag on mobile, or use move controls — then save a new PDF with pdf-lib that keeps every page’s content, size and orientation."
          steps={[
            "Upload a PDF. Thumbnails load for the first 200 pages; later pages appear as numbered tiles you can still move.",
            "Drag a page onto a new spot, or select a page and use Left / Right / To start / To end.",
            "Watch the updated page sequence. Reset restores the original order.",
            "Press Save new order, preview the result, and download the rearranged PDF.",
          ]}
          tips={[
            "On phones, press and drag a tile (not the arrow buttons) to reorder. Arrows still move one step at a time.",
            "The badge shows the new position; the label shows the original page number.",
            "Reverse order is handy for documents scanned back-to-front.",
            "Need to rotate or delete while reordering? Use Organize PDF Pages.",
          ]}
          faqs={[
            {
              question: "How do I reorder on a phone?",
              answer:
                "Touch-drag a page tile to a new position, or tap a page then use the move buttons. Arrow buttons under each tile also work.",
            },
            {
              question: "Will reordering lose pages or quality?",
              answer:
                "No. Every page is copied once with pdf-lib. Content, dimensions and rotation are preserved.",
            },
            {
              question: "What about large PDFs?",
              answer:
                "Thumbnails render progressively (first 200). All pages remain in the sequence and are included in the saved file.",
            },
            {
              question: "Are encrypted files supported?",
              answer: "Unlock the PDF first, then upload it here.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />

            {loadError && (
              <Alert variant="error" title="Cannot open PDF" onDismiss={() => setLoadError(null)}>
                {loadError}
              </Alert>
            )}

            {file && !loadError && order.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="mr-auto flex items-center gap-1.5 text-sm text-muted">
                    <GripVertical className="size-4 text-blue" aria-hidden="true" />
                    {order.length} pages · drag or touch-drag to rearrange
                    {thumbs.loading ? " · loading previews…" : ""}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || selectedIndex === null || selectedIndex === 0}
                    onClick={() => moveSelected("start")}
                    leftIcon={<ArrowUpToLine className="size-4" aria-hidden="true" />}
                  >
                    To start
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || selectedIndex === null || selectedIndex === 0}
                    onClick={() => moveSelected("left")}
                    leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
                  >
                    Left
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || selectedIndex === null || selectedIndex === order.length - 1}
                    onClick={() => moveSelected("right")}
                    leftIcon={<ArrowRight className="size-4" aria-hidden="true" />}
                  >
                    Right
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || selectedIndex === null || selectedIndex === order.length - 1}
                    onClick={() => moveSelected("end")}
                    leftIcon={<ArrowDownToLine className="size-4" aria-hidden="true" />}
                  >
                    To end
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setOrder((o) => [...o].reverse())}
                    leftIcon={<ArrowUpDown className="size-4" aria-hidden="true" />}
                  >
                    Reverse
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy || unchanged}
                    onClick={resetOrder}
                    leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
                  >
                    Reset order
                  </Button>
                </div>

                <div className="rounded-xl border border-border bg-surface px-4 py-3">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">Updated page sequence</p>
                  <p className="mt-1 break-words font-mono text-sm text-navy" aria-live="polite">
                    {sequenceLabel || "—"}
                  </p>
                  {selectedIndex !== null && (
                    <p className="mt-1 text-xs text-muted">
                      Selected position {selectedIndex + 1} (original page {order[selectedIndex] + 1})
                    </p>
                  )}
                </div>

                <SortableGrid
                  label="Pages in new order"
                  items={items}
                  disabled={busy}
                  onMove={move}
                  renderItem={(item, index) => (
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={selectedIndex === index}
                      onClick={() => setSelectedIndex(index)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedIndex(index);
                        }
                      }}
                      className="outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 rounded-xl"
                    >
                      <PageTile
                        pageIndex={item.pageIndex}
                        url={thumbs.urlFor(item.pageIndex)}
                        position={index + 1}
                        className={
                          selectedIndex === index ? "ring-2 ring-blue ring-offset-2" : undefined
                        }
                        actions={
                          <>
                            <TileButton
                              label={`Move original page ${item.pageIndex + 1} left`}
                              disabled={busy || index === 0}
                              onClick={() => move(index, index - 1)}
                            >
                              <ArrowLeft className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Move original page ${item.pageIndex + 1} right`}
                              disabled={busy || index === items.length - 1}
                              onClick={() => move(index, index + 1)}
                            >
                              <ArrowRight className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Move original page ${item.pageIndex + 1} to start`}
                              disabled={busy || index === 0}
                              onClick={() => move(index, 0)}
                            >
                              <ArrowUpToLine className="size-3.5" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Move original page ${item.pageIndex + 1} to end`}
                              disabled={busy || index === items.length - 1}
                              onClick={() => move(index, items.length - 1)}
                            >
                              <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                            </TileButton>
                          </>
                        }
                      />
                    </div>
                  )}
                />

                {order.length > THUMB_LIMIT && (
                  <p className="text-xs text-muted">
                    Showing image previews for the first {THUMB_LIMIT} pages. Remaining pages are numbered
                    placeholders and are still included when you save.
                  </p>
                )}
              </div>
            )}
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Pages rearranged!"
          successMessage={
            result &&
            `Your PDF has ${result.pageCount} pages in the new order (${formatBytes(result.blob.size)}).`
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() =>
                  downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-reordered.pdf`)
                }
                downloadLabel="Download reordered PDF"
                onReset={reset}
                resetLabel="Reorder another PDF"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Result preview</h2>
            <PdfPreview file={result.blob} maxPages={60} thumbnailWidth={140} />
          </div>
        )}

        {!done && (
          <div className="space-y-3 border-t border-border pt-4">
            {file && order.length > 0 && unchanged && (
              <Alert variant="info">Move at least one page to a new position, then save.</Alert>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={handleSave}
                loading={busy}
                disabled={!file || !!loadError || order.length === 0 || unchanged}
                leftIcon={<ArrowUpDown className="size-5" aria-hidden="true" />}
                className="bg-blue hover:bg-blue-dark"
              >
                Save new order
              </Button>
              {file && !busy && (
                <Button variant="outline" size="lg" onClick={reset}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolShell>
  );
}

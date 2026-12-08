"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  FileOutput,
  LayoutGrid,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
  Undo2,
} from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  deleteOrganizePages,
  duplicateOrganizePage,
  extractOrganizedPages,
  formatOrganizeSequence,
  organizePdf,
  rotateOrganizePage,
  type OrganizePage,
} from "@/lib/pdf/organize";
import type { PdfResult } from "@/lib/pdf/types";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useOrganizeDocument } from "@/hooks/useOrganizeDocument";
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

const tool = getToolBySlug("organize-pdf")!;

/** Max pages with live thumbnails — later pages stay editable as placeholders. */
const THUMB_LIMIT = 200;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<PdfResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [extractBusy, setExtractBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const doc = useOrganizeDocument();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing" || extractBusy;
  const done = proc.status === "success" && result !== null;

  const thumbs = usePdfThumbnails(file && !loadError ? file : null, {
    width: 150,
    maxPages: THUMB_LIMIT,
    onPageCount: (count) => {
      doc.init(count);
    },
    onError: (error) => {
      doc.clear();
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

  const sequenceLabel = useMemo(() => formatOrganizeSequence(doc.pages), [doc.pages]);
  const hasSelection = doc.selectedIds.length > 0;

  function updateFiles(next: File[]) {
    setFiles(next);
    doc.clear();
    setLoadError(null);
    setActionError(null);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  function onTileActivate(page: OrganizePage, event: React.MouseEvent | React.KeyboardEvent) {
    const mode =
      "shiftKey" in event && event.shiftKey
        ? "range"
        : "metaKey" in event && (event.metaKey || event.ctrlKey)
          ? "toggle"
          : "replace";
    doc.select(page.id, mode);
  }

  function runSafe(action: () => void) {
    try {
      setActionError(null);
      action();
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  }

  async function handleExtract() {
    if (!file || doc.selectedIds.length === 0) return;
    setExtractBusy(true);
    setActionError(null);
    try {
      const extracted = await extractOrganizedPages(file, doc.pages, doc.selectedIds);
      downloadBlob(
        extracted.blob,
        `${getBaseName(file.name)}-extracted-${extracted.pageCount}p.pdf`,
      );
    } catch (error) {
      setActionError(getErrorMessage(error, "Could not extract pages."));
    } finally {
      setExtractBusy(false);
    }
  }

  async function handleSave() {
    if (!file || doc.pages.length === 0 || doc.unchanged) return;
    const output = await proc.run(async () => {
      proc.setProgress(15, "Applying reorder, rotation and page changes…");
      const organized = await organizePdf(file, doc.pages);
      proc.setProgress(90, "Saving PDF…");
      return organized;
    });
    if (output) setResult(output);
  }

  function resetAll() {
    proc.reset();
    setFiles([]);
    doc.clear();
    setLoadError(null);
    setActionError(null);
    setResult(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Organize PDF Pages"
          intro="One workspace for every common page fix. Reorder, rotate, delete, duplicate and extract pages, then download a single organized PDF — all changes combine before export."
          steps={[
            "Upload your PDF. Every page appears as a thumbnail in the organizer grid.",
            "Select one or more pages (click, Ctrl/Cmd+click, or Shift+click for a range).",
            "Reorder by drag-and-drop or arrows. Rotate, duplicate, delete or extract the selection.",
            "Use Undo / Redo freely, or Reset to restore the original document. Save when the sequence looks right.",
          ]}
          tips={[
            "All edits stay in working memory until you download — rotate, delete and reorder stack together in one pdf-lib pass.",
            "Extract downloads the current selection (with rotations) without changing the document you are still editing.",
            "Keep only selected removes everything else from the working list; Undo brings those pages back.",
            "Thumbnails load for the first 200 pages. Pages beyond that stay fully editable as numbered placeholders.",
          ]}
          faqs={[
            {
              question: "What can I do in the organizer?",
              answer:
                "Reorder pages, rotate them, delete or duplicate pages, extract a selection as a separate PDF, and undo or redo any step before downloading.",
            },
            {
              question: "Can I combine several operations?",
              answer:
                "Yes. Reorder, rotate, delete and duplicate as much as you need. The final download applies every change together, so page content is not re-encoded repeatedly.",
            },
            {
              question: "How does multi-select work?",
              answer:
                "Click a page to select it. Hold Ctrl (Windows) or Cmd (Mac) to add or remove pages. Hold Shift to select a range. Toolbar actions apply to the selection.",
            },
            {
              question: "Are my pages sent to a server?",
              answer: "No. Thumbnails and the final PDF are produced entirely inside your browser.",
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
              <Alert variant="warning" title="Could not read this PDF">
                {loadError}
              </Alert>
            )}

            {file && !loadError && thumbs.error && doc.pages.length === 0 && (
              <Alert variant="warning" title="Could not read this PDF">
                {thumbs.error}
              </Alert>
            )}

            {actionError && (
              <Alert variant="warning" title="Action failed" onDismiss={() => setActionError(null)}>
                {actionError}
              </Alert>
            )}

            {file && doc.pages.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="mr-auto text-sm text-muted" aria-live="polite">
                    {doc.pages.length} {doc.pages.length === 1 ? "page" : "pages"} in document
                    {hasSelection ? ` · ${doc.selectedIds.length} selected` : ""}
                    {thumbs.loading ? " · loading previews…" : ""}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !doc.canUndo}
                    onClick={doc.undo}
                    leftIcon={<Undo2 className="size-4" aria-hidden="true" />}
                  >
                    Undo
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !doc.canRedo}
                    onClick={doc.redo}
                    leftIcon={<Redo2 className="size-4" aria-hidden="true" />}
                  >
                    Redo
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy || doc.unchanged}
                    onClick={() => runSafe(doc.reset)}
                    leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
                  >
                    Reset
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
                  <Button size="sm" variant="outline" disabled={busy} onClick={doc.selectAll}>
                    Select all
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy || !hasSelection}
                    onClick={doc.clearSelection}
                  >
                    Clear
                  </Button>
                  <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => runSafe(() => doc.rotateSelected(90))}
                    leftIcon={<RotateCw className="size-4" aria-hidden="true" />}
                  >
                    Rotate {hasSelection ? "selected" : "all"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => runSafe(() => doc.rotateSelected(-90))}
                    leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
                  >
                    Rotate left
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !hasSelection}
                    onClick={() => runSafe(doc.duplicateSelected)}
                    leftIcon={<Copy className="size-4" aria-hidden="true" />}
                  >
                    Duplicate
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !hasSelection || doc.selectedIds.length >= doc.pages.length}
                    onClick={() => runSafe(doc.deleteSelected)}
                    leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
                  >
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !hasSelection || doc.selectedIds.length >= doc.pages.length}
                    onClick={() => runSafe(doc.keepOnlySelected)}
                    leftIcon={<Scissors className="size-4" aria-hidden="true" />}
                  >
                    Keep only
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !hasSelection}
                    loading={extractBusy}
                    onClick={handleExtract}
                    leftIcon={<FileOutput className="size-4" aria-hidden="true" />}
                  >
                    Extract
                  </Button>
                </div>

                <div className="rounded-xl border border-border bg-white px-3 py-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Output sequence</p>
                  <p className="mt-1 font-mono text-sm text-navy break-all" aria-live="polite">
                    {sequenceLabel || "—"}
                  </p>
                </div>

                <SortableGrid
                  label="Organize pages"
                  items={doc.pages}
                  disabled={busy}
                  onMove={(from, to) => doc.move(from, to)}
                  renderItem={(page, index) => (
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={doc.isSelected(page.id)}
                      onClick={(event) => onTileActivate(page, event)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onTileActivate(page, event);
                        }
                      }}
                      className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
                    >
                      <PageTile
                        pageIndex={page.sourceIndex}
                        url={thumbs.urlFor(page.sourceIndex)}
                        rotation={page.rotation}
                        selected={doc.isSelected(page.id)}
                        position={index + 1}
                        actions={
                          <>
                            <TileButton
                              label={`Move page ${page.sourceIndex + 1} left`}
                              disabled={busy || index === 0}
                              onClick={() => doc.move(index, index - 1)}
                            >
                              <ArrowLeft className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Move page ${page.sourceIndex + 1} right`}
                              disabled={busy || index === doc.pages.length - 1}
                              onClick={() => doc.move(index, index + 1)}
                            >
                              <ArrowRight className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Rotate page ${page.sourceIndex + 1} clockwise`}
                              disabled={busy}
                              onClick={() =>
                                runSafe(() => doc.commit((pages) => rotateOrganizePage(pages, page.id, 90)))
                              }
                            >
                              <RotateCw className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Duplicate page ${page.sourceIndex + 1}`}
                              disabled={busy}
                              onClick={() =>
                                runSafe(() => doc.commit((pages) => duplicateOrganizePage(pages, page.id)))
                              }
                            >
                              <Copy className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Delete page ${page.sourceIndex + 1}`}
                              tone="danger"
                              disabled={busy || doc.pages.length <= 1}
                              onClick={() =>
                                runSafe(() => doc.commit((pages) => deleteOrganizePages(pages, [page.id])))
                              }
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </TileButton>
                          </>
                        }
                      />
                    </div>
                  )}
                />
              </div>
            )}
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={undefined}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Your PDF is organized!"
          successMessage={
            result &&
            `The new PDF has ${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"} (${formatBytes(result.blob.size)}).`
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() =>
                  downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-organized.pdf`)
                }
                downloadLabel="Download organized PDF"
                onReset={resetAll}
                resetLabel="Organize another PDF"
              />
            )
          }
        />

        {done && result && <PdfPreview file={result.blob} maxPages={60} thumbnailWidth={140} />}

        {!done && (
          <div className="space-y-3">
            {file && doc.pages.length > 0 && doc.unchanged && (
              <Alert variant="info">
                Make a change — reorder, rotate, delete, duplicate or extract — then save. Combined edits export in one
                pass.
              </Alert>
            )}
            <Button
              size="lg"
              onClick={handleSave}
              loading={proc.status === "processing"}
              disabled={!file || doc.pages.length === 0 || doc.unchanged || busy}
              leftIcon={<LayoutGrid className="size-5" aria-hidden="true" />}
            >
              Save organized PDF
            </Button>
          </div>
        )}
      </div>
    </ToolShell>
  );
}

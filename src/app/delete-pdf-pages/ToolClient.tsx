"use client";

import { useMemo, useState } from "react";
import { FileX, RotateCcw, Undo2 } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { deletePages, type DeletePagesResult } from "@/lib/pdf/deletePages";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, formatPageRanges, getBaseName } from "@/lib/utils";
import { usePageSelection } from "@/hooks/usePageSelection";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageSelectionPanel } from "@/components/tools/PageSelectionPanel";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("delete-pdf-pages")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<DeletePagesResult | null>(null);
  const [outputName, setOutputName] = useState("pages-removed.pdf");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectionHistory, setSelectionHistory] = useState<string[]>([]);
  const selection = usePageSelection();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const pageCount = selection.pageCount;
  const deleteCount = selection.selected.length;
  const remainingCount = pageCount != null ? Math.max(0, pageCount - deleteCount) : null;
  const allSelected = !!pageCount && deleteCount >= pageCount;
  const invalid = deleteCount === 0 || !!selection.error || allSelected || !!loadError;

  function pushHistory(previousText: string) {
    setSelectionHistory((prev) => [...prev.slice(-19), previousText]);
  }

  function updateFiles(next: File[]) {
    setFiles(next);
    selection.clear();
    setSelectionHistory([]);
    setLoadError(null);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  function handlePreviewError(error: unknown) {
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
  }

  const selectionForPanel = useMemo(
    () => ({
      ...selection,
      setText: (value: string) => {
        if (value !== selection.text) pushHistory(selection.text);
        selection.setText(value);
      },
    }),
    // selection fields change often; intentional rebind each render via deps
    [selection],
  );

  function undoSelection() {
    setSelectionHistory((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = next.pop()!;
      selection.setText(last);
      return next;
    });
  }

  function resetSelection() {
    if (selection.text !== "" || selection.selected.length > 0) {
      pushHistory(selection.text);
    }
    selection.clear();
  }

  async function handleDelete() {
    if (!file || invalid) return;
    const pages = selection.selected;
    const output = await proc.run(async () => {
      proc.setProgress(15, `Removing ${pages.length} ${pages.length === 1 ? "page" : "pages"}…`);
      const deleted = await deletePages(file, pages);
      proc.setProgress(90, "Saving PDF…");
      return deleted;
    });
    if (output) {
      setResult(output);
      setOutputName(`${getBaseName(file.name)}-pages-removed.pdf`);
    }
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
    selection.clear();
    setSelectionHistory([]);
    setLoadError(null);
  }

  const remainingLabel = result ? formatPageRanges(result.remainingIndexes) : "";

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Delete PDF Pages"
          intro="Remove blank, duplicate or confidential pages from a PDF. Select pages visually or by range, see how many will remain, then download a cleaned file — your original stays untouched."
          steps={[
            "Upload a PDF. Thumbnails and page numbers appear for every page.",
            "Click pages to mark them for deletion, or type a range such as 2, 4-6. Click again to deselect, or use Deselect all.",
            "Check pages selected for deletion and the remaining page count before you continue.",
            "Press Delete Pages and download the modified PDF. Use Undo or Reset selection if you change your mind first.",
          ]}
          tips={[
            "At least one page must remain — deleting every page is blocked.",
            "Invert is useful when it is easier to pick the pages you want to keep.",
            "Odd/Even helps remove blank backs from double-sided scans.",
            "Undo restores your previous selection; Reset selection clears all marks.",
          ]}
          faqs={[
            {
              question: "Can I undo after downloading?",
              answer:
                "The new PDF permanently omits removed pages. Your original upload is never changed, so you can run the tool again from the source file.",
            },
            {
              question: "Are remaining pages reordered?",
              answer: "No. Kept pages stay in their original document order.",
            },
            {
              question: "Does quality change?",
              answer: "No. Remaining pages are copied with pdf-lib exactly as they were.",
            },
            {
              question: "What about encrypted PDFs?",
              answer: "Unlock the file first, then upload it here.",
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

            {file && !loadError && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || selectionHistory.length === 0}
                    onClick={undoSelection}
                    leftIcon={<Undo2 className="size-4" aria-hidden="true" />}
                  >
                    Undo
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || deleteCount === 0}
                    onClick={resetSelection}
                    leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
                  >
                    Reset selection
                  </Button>
                </div>

                <PageSelectionPanel
                  file={file}
                  selection={selectionForPanel}
                  disabled={busy}
                  label="Pages to delete"
                  hint="Click thumbnails or type ranges like 2, 4-6. Click again to deselect. Deselect all clears the selection."
                  hideSelectAll
                  onPreviewError={handlePreviewError}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-error/25 bg-error-soft/50 p-4">
                    <p className="text-xs font-semibold tracking-wide text-error uppercase">Selected for deletion</p>
                    <p className="mt-1 text-2xl font-bold text-navy" aria-live="polite">
                      {deleteCount}
                      {pageCount != null && (
                        <span className="text-base font-medium text-muted"> / {pageCount}</span>
                      )}
                    </p>
                    {deleteCount > 0 && !selection.error && (
                      <p className="mt-1 text-xs text-muted">Pages {formatPageRanges(selection.selected)}</p>
                    )}
                  </div>
                  <div className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">Remaining after delete</p>
                    <p
                      className={`mt-1 text-2xl font-bold ${allSelected ? "text-error" : "text-navy"}`}
                      aria-live="polite"
                    >
                      {remainingCount == null ? "—" : remainingCount}
                      {pageCount != null && (
                        <span className="text-base font-medium text-muted">
                          {" "}
                          page{remainingCount === 1 ? "" : "s"}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {allSelected
                        ? "At least one page must remain."
                        : "Order of remaining pages is preserved."}
                    </p>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Pages deleted!"
          successMessage={
            result && (
              <>
                Removed {result.deletedIndexes.length}{" "}
                {result.deletedIndexes.length === 1 ? "page" : "pages"}. {result.pageCount} remain (
                {formatBytes(result.blob.size)}
                {remainingLabel ? ` · pages ${remainingLabel}` : ""}).
              </>
            )
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() => downloadBlob(result.blob, outputName)}
                downloadLabel="Download PDF"
                onReset={reset}
                resetLabel="Edit another PDF"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold tracking-wide text-navy uppercase">
              Result preview ({result.pageCount} remaining)
            </h2>
            <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />
          </div>
        )}

        {!done && (
          <div className="space-y-3 border-t border-border pt-4">
            {allSelected && (
              <Alert variant="warning">At least one page must remain. Deselect a page to continue.</Alert>
            )}
            {selection.error && <Alert variant="error">{selection.error}</Alert>}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                variant="danger"
                onClick={handleDelete}
                loading={busy}
                disabled={!file || invalid}
                leftIcon={<FileX className="size-5" aria-hidden="true" />}
              >
                {deleteCount > 0
                  ? `Delete ${deleteCount} ${deleteCount === 1 ? "page" : "pages"}`
                  : "Delete Pages"}
              </Button>
              {file && !busy && (
                <Button variant="outline" size="lg" onClick={reset}>
                  Clear file
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolShell>
  );
}

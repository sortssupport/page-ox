"use client";

import { useState } from "react";
import { Download, FileArchive, FileOutput, Plus, Trash2 } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { extractToParts, zipExtractParts, type ExtractOutputMode, type ExtractPart } from "@/lib/pdf/extract";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { usePageSelection } from "@/hooks/usePageSelection";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ChoiceGroup } from "@/components/tools/ChoiceGroup";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageSelectionPanel } from "@/components/tools/PageSelectionPanel";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("extract-pdf-pages")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<ExtractOutputMode>("combined");
  const [keepOrder, setKeepOrder] = useState(true);
  const [ranges, setRanges] = useState<string[]>([""]);
  const [parts, setParts] = useState<ExtractPart[]>([]);
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const selection = usePageSelection();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && parts.length > 0;
  const activeRanges = ranges.map((r) => r.trim()).filter(Boolean);

  const canExtract = (() => {
    if (!file || loadError) return false;
    if (mode === "ranges") return activeRanges.length > 0;
    return selection.selected.length > 0 && !selection.error;
  })();

  function updateFiles(next: File[]) {
    setFiles(next);
    selection.clear();
    setLoadError(null);
    setParts([]);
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

  async function handleExtract() {
    if (!file || !canExtract) return;
    const output = await proc.run(async (signal) => {
      const common = {
        signal,
        onProgress: (p: number, m?: string) => proc.setProgress(p, m),
        baseName: getBaseName(file.name),
      };
      if (mode === "ranges") {
        return extractToParts(file, { ...common, mode: "ranges", ranges: activeRanges });
      }
      return extractToParts(file, {
        ...common,
        mode,
        pages: selection.selected,
        keepSelectionOrder: keepOrder,
      });
    });
    if (output) setParts(output);
  }

  async function downloadZip() {
    setZipping(true);
    setZipError(null);
    try {
      const blob = await zipExtractParts(parts);
      downloadBlob(blob, `${file ? getBaseName(file.name) : "extracted"}_pages.zip`);
    } catch (error) {
      setZipError(getErrorMessage(error, "The ZIP file could not be created."));
    } finally {
      setZipping(false);
    }
  }

  function reset() {
    proc.reset();
    setFiles([]);
    selection.clear();
    setParts([]);
    setRanges([""]);
    setZipError(null);
    setLoadError(null);
  }

  const totalSize = parts.reduce((sum, p) => sum + p.blob.size, 0);

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Extract PDF Pages"
          intro="Pull only the pages you need into a new PDF — or several PDFs — without deleting anything from the original. Extraction copies pages with pdf-lib so size and orientation stay the same."
          steps={[
            "Upload a PDF. Selectable thumbnails appear for every page.",
            "Click pages or type a range such as 1-3, 5, 8-10. Use All / Clear for select all and deselect all.",
            "Choose one combined PDF, one file per page, or multiple custom range files.",
            "Press Extract Pages, preview the result, then download each file or a ZIP.",
          ]}
          tips={[
            "The selected page count is always shown next to the selection controls.",
            "Combined mode can follow the order you clicked or typed, or keep document order.",
            "Range mode is ideal when you need several extracts (e.g. pages 1-2 and 5-8) in one run.",
            "Password-protected or corrupted PDFs are rejected with a clear message.",
          ]}
          faqs={[
            {
              question: "What is the difference between extract and split?",
              answer:
                "Extract builds new PDFs from the pages you choose. Split cuts a whole document into chunks by every page, every N pages, or ranges.",
            },
            {
              question: "Are page dimensions preserved?",
              answer:
                "Yes. Pages are copied with pdf-lib, so media box size and rotation stay intact.",
            },
            {
              question: "Can I get multiple output files?",
              answer:
                "Yes. Use “One PDF per page” or “Custom range files”, then download individually or as a ZIP.",
            },
            {
              question: "Is my document uploaded?",
              answer: "No. Everything runs in your browser.",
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
                <ChoiceGroup
                  legend="Output"
                  value={mode}
                  onChange={setMode}
                  disabled={busy}
                  columnsClassName="sm:grid-cols-3"
                  options={[
                    {
                      value: "combined",
                      label: "One PDF",
                      description: "All selected pages in a single file.",
                    },
                    {
                      value: "separate",
                      label: "One PDF per page",
                      description: "Each selected page becomes its own file.",
                    },
                    {
                      value: "ranges",
                      label: "Custom range files",
                      description: "Each range row becomes a PDF.",
                    },
                  ]}
                />

                {mode === "ranges" ? (
                  <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
                    <p className="text-sm font-semibold text-navy">
                      Output files
                      {selection.pageCount ? ` · document has ${selection.pageCount} pages` : ""}
                    </p>
                    {ranges.map((range, index) => (
                      <div key={index} className="flex items-end gap-2">
                        <Input
                          wrapperClassName="flex-1"
                          label={`File ${index + 1} pages`}
                          value={range}
                          onChange={(e) => setRanges(ranges.map((r, i) => (i === index ? e.target.value : r)))}
                          placeholder="e.g. 1-3 or 5, 8-10"
                          disabled={busy}
                          autoComplete="off"
                          spellCheck={false}
                        />
                        <Button
                          variant="ghost"
                          size="md"
                          aria-label={`Remove file ${index + 1}`}
                          disabled={busy || ranges.length === 1}
                          onClick={() => setRanges(ranges.filter((_, i) => i !== index))}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy || ranges.length >= 50}
                      onClick={() => setRanges([...ranges, ""])}
                      leftIcon={<Plus className="size-4" aria-hidden="true" />}
                    >
                      Add another file
                    </Button>
                    <PageSelectionPanel
                      file={file}
                      selection={selection}
                      disabled={busy}
                      previewOnly
                      onPreviewError={handlePreviewError}
                    />
                  </div>
                ) : (
                  <>
                    <PageSelectionPanel
                      file={file}
                      selection={selection}
                      disabled={busy}
                      label="Pages to extract"
                      hint="Click thumbnails or type ranges like 1-3, 5, 8-10. All = select all, Clear = deselect all."
                      onPreviewError={handlePreviewError}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
                      <p className="font-semibold text-navy" aria-live="polite">
                        {selection.selected.length}{" "}
                        {selection.selected.length === 1 ? "page" : "pages"} selected
                        {selection.pageCount != null && (
                          <span className="font-normal text-muted">
                            {" "}
                            of {selection.pageCount}
                          </span>
                        )}
                      </p>
                      {mode === "combined" && (
                        <label className="flex cursor-pointer items-start gap-2 text-navy-soft">
                          <input
                            type="checkbox"
                            checked={keepOrder}
                            onChange={(e) => setKeepOrder(e.target.checked)}
                            disabled={busy}
                            className="mt-0.5 size-4 accent-blue"
                          />
                          <span>Follow my selection order</span>
                        </label>
                      )}
                    </div>
                  </>
                )}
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
          successTitle={`Created ${parts.length} ${parts.length === 1 ? "file" : "files"}`}
          successMessage={`${formatBytes(totalSize)} total. Download individually${parts.length > 1 ? " or as a ZIP" : ""}.`}
          actions={
            <ResultButtons
              onReset={reset}
              resetLabel="Extract from another PDF"
              onDownload={
                parts.length > 1
                  ? () => {
                      void downloadZip();
                    }
                  : () => downloadBlob(parts[0].blob, parts[0].filename)
              }
              downloadLabel={
                parts.length > 1
                  ? zipping
                    ? "Building ZIP…"
                    : "Download all as ZIP"
                  : "Download extracted PDF"
              }
            />
          }
        />

        {zipError && (
          <Alert variant="error" title="ZIP failed" onDismiss={() => setZipError(null)}>
            {zipError}
          </Alert>
        )}

        {done && (
          <div className="space-y-4">
            <ul aria-label="Extracted files" className="divide-y divide-border rounded-xl border border-border bg-white">
              {parts.map((part) => (
                <li key={part.filename} className="flex flex-wrap items-center gap-3 p-3">
                  <FileArchive className="size-5 shrink-0 text-blue" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy" title={part.filename}>
                      {part.filename}
                    </p>
                    <p className="text-xs text-muted">
                      Pages {part.label} · {part.pageIndexes.length}{" "}
                      {part.pageIndexes.length === 1 ? "page" : "pages"} · {formatBytes(part.blob.size)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadBlob(part.blob, part.filename)}
                    leftIcon={<Download className="size-4" aria-hidden="true" />}
                  >
                    Download
                  </Button>
                </li>
              ))}
            </ul>

            {parts[0] && (
              <div className="space-y-2">
                <h2 className="text-sm font-bold tracking-wide text-navy uppercase">
                  Preview · first result
                </h2>
                <PdfPreview file={parts[0].blob} maxPages={24} thumbnailWidth={140} />
              </div>
            )}
          </div>
        )}

        {!done && (
          <div className="space-y-3 border-t border-border pt-4">
            {file && mode !== "ranges" && selection.selected.length === 0 && !selection.error && (
              <Alert variant="info">Select at least one page to extract.</Alert>
            )}
            {selection.error && <Alert variant="error">{selection.error}</Alert>}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={handleExtract}
                loading={busy}
                disabled={!canExtract}
                leftIcon={<FileOutput className="size-5" aria-hidden="true" />}
                className="bg-blue hover:bg-blue-dark"
              >
                Extract Pages
              </Button>
              {busy && (
                <Button variant="outline" size="lg" onClick={proc.abort}>
                  Cancel
                </Button>
              )}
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

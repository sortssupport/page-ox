"use client";

import { useMemo, useState } from "react";
import { Download, FileArchive, Plus, Scissors, Trash2 } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { splitPdf, zipSplitParts, type SplitPart } from "@/lib/pdf/split";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, formatPageRanges, getBaseName, parsePageRanges } from "@/lib/utils";
import { usePageSelection, formatOrderedPages } from "@/hooks/usePageSelection";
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

const tool = getToolBySlug("split-pdf")!;

type SplitMode = "single" | "ranges" | "every" | "selected";
type SelectedOutput = "separate" | "grouped";

interface PlannedPart {
  id: string;
  label: string;
  pageIndexes: number[];
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<SplitMode>("single");
  const [ranges, setRanges] = useState<string[]>([""]);
  const [everyN, setEveryN] = useState("2");
  const [selectedOutput, setSelectedOutput] = useState<SelectedOutput>("separate");
  const [parts, setParts] = useState<SplitPart[]>([]);
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const selection = usePageSelection();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && parts.length > 0;
  const pageCount = selection.pageCount;
  const activeRanges = ranges.map((r) => r.trim()).filter(Boolean);
  const everyValue = Number(everyN);

  const validatedRanges = useMemo(() => {
    if (!pageCount) return { ok: false as const, errors: [] as string[], groups: [] as number[][] };
    if (mode !== "ranges") return { ok: true as const, errors: [] as string[], groups: [] as number[][] };
    if (activeRanges.length === 0) {
      return { ok: false as const, errors: ["Enter at least one page range."], groups: [] as number[][] };
    }
    const errors: string[] = [];
    const groups: number[][] = [];
    for (const range of activeRanges) {
      try {
        groups.push(parsePageRanges(range, pageCount));
        errors.push("");
      } catch (error) {
        errors.push(getErrorMessage(error));
      }
    }
    return { ok: errors.every((e) => !e), errors, groups };
  }, [mode, activeRanges, pageCount]);

  const planned: PlannedPart[] = useMemo(() => {
    if (!pageCount) return [];
    if (mode === "single") {
      return Array.from({ length: pageCount }, (_, i) => ({
        id: `p-${i}`,
        label: `Page ${i + 1}`,
        pageIndexes: [i],
      }));
    }
    if (mode === "every") {
      const n = Math.floor(everyValue);
      if (!Number.isInteger(n) || n < 1) return [];
      const out: PlannedPart[] = [];
      for (let start = 0; start < pageCount; start += n) {
        const indexes = Array.from({ length: Math.min(n, pageCount - start) }, (_, k) => start + k);
        out.push({
          id: `e-${start}`,
          label: `Pages ${formatPageRanges(indexes)}`,
          pageIndexes: indexes,
        });
      }
      return out;
    }
    if (mode === "ranges") {
      if (!validatedRanges.ok) return [];
      return validatedRanges.groups.map((indexes, i) => ({
        id: `r-${i}`,
        label: `File ${i + 1}: pages ${formatPageRanges(indexes)}`,
        pageIndexes: indexes,
      }));
    }
    if (selection.selected.length === 0 || selection.error) return [];
    if (selectedOutput === "grouped") {
      return [
        {
          id: "sel-group",
          label: `Pages ${formatOrderedPages(selection.selected)}`,
          pageIndexes: [...selection.selected],
        },
      ];
    }
    return selection.selected.map((i) => ({
      id: `sel-${i}`,
      label: `Page ${i + 1}`,
      pageIndexes: [i],
    }));
  }, [mode, pageCount, everyValue, validatedRanges, selection.selected, selection.error, selectedOutput]);

  const settingsValid = (() => {
    if (!file || !pageCount || loadError) return false;
    if (mode === "single") return pageCount >= 1;
    if (mode === "every") return Number.isInteger(everyValue) && everyValue >= 1;
    if (mode === "ranges") return validatedRanges.ok;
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

  async function handleSplit() {
    if (!file || !settingsValid) return;
    const output = await proc.run(async (signal) => {
      const common = {
        signal,
        onProgress: (p: number, m?: string) => proc.setProgress(p, m),
        baseName: getBaseName(file.name),
      };
      if (mode === "single") return splitPdf(file, { ...common, mode: "single" });
      if (mode === "ranges") return splitPdf(file, { ...common, mode: "ranges", ranges: activeRanges });
      if (mode === "every") return splitPdf(file, { ...common, mode: "every", everyN: everyValue });
      return splitPdf(file, {
        ...common,
        mode: "pages",
        pages: selection.selected,
        group: selectedOutput === "grouped",
      });
    });
    if (output) setParts(output);
  }

  async function downloadZip() {
    setZipping(true);
    setZipError(null);
    try {
      const blob = await zipSplitParts(parts);
      downloadBlob(blob, `${file ? getBaseName(file.name) : "split"}_split.zip`);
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

  function addSelectionAsRange() {
    if (selection.selected.length === 0 || selection.error) return;
    const text = formatOrderedPages(selection.selected);
    setRanges((prev) => {
      const next = prev.length === 1 && prev[0]?.trim() === "" ? [text] : [...prev, text];
      return next.slice(0, 50);
    });
    setMode("ranges");
  }

  const totalSize = parts.reduce((sum, p) => sum + p.blob.size, 0);

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Split PDF"
          intro="Divide one PDF into smaller files — every page, custom ranges like 1-5 and 8-12, fixed chunks, or only the pages you select. Splitting runs in your browser with pdf-lib."
          steps={[
            "Upload a PDF. Thumbnails of every page appear so you can see the document.",
            "Choose a split mode: every page, custom ranges, every N pages, or selected pages.",
            "Click thumbnails to select pages, or type ranges such as 1-5, 8-12. Review the planned outputs.",
            "Press Split PDF, then download each file or grab everything as a ZIP.",
          ]}
          tips={[
            "Custom ranges can mix pages and spans — for example 1, 3, 7-9 — and each row becomes its own PDF.",
            "Use Select pages mode when you only need a handful of pages as separate files or one combined extract.",
            "Click Add selection as range to turn your thumbnail picks into a custom range row.",
            "Password-protected PDFs must be unlocked before splitting.",
          ]}
          faqs={[
            {
              question: "What is the difference between ranges and selected pages?",
              answer:
                "Ranges let you define multiple output files with typed page lists. Selected pages uses thumbnail clicks — you can emit one PDF per selected page or one PDF with all of them.",
            },
            {
              question: "Does splitting reduce quality?",
              answer: "No. Pages are copied with pdf-lib, so text, images and layout stay identical.",
            },
            {
              question: "Can overlapping ranges appear in more than one file?",
              answer: "Yes. The same page can be included in several custom-range outputs if you need that.",
            },
            {
              question: "Where are my files processed?",
              answer: "Entirely in your browser. Nothing is uploaded to a server.",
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
                  legend="Split mode"
                  value={mode}
                  onChange={setMode}
                  disabled={busy}
                  columnsClassName="sm:grid-cols-2 lg:grid-cols-4"
                  options={[
                    { value: "single", label: "Every page", description: "One PDF per page." },
                    { value: "ranges", label: "Custom ranges", description: "e.g. 1-5, 8-12." },
                    { value: "every", label: "Every N pages", description: "Equal-sized chunks." },
                    { value: "selected", label: "Selected pages", description: "Click thumbnails." },
                  ]}
                />

                {mode === "ranges" && (
                  <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-navy">
                        Output files{pageCount ? ` · ${pageCount} pages in document` : ""}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy || selection.selected.length === 0 || !!selection.error}
                        onClick={addSelectionAsRange}
                      >
                        Add selection as range
                      </Button>
                    </div>
                    {ranges.map((range, index) => (
                      <div key={index} className="flex items-end gap-2">
                        <Input
                          wrapperClassName="flex-1"
                          label={`File ${index + 1} pages`}
                          value={range}
                          onChange={(e) => setRanges(ranges.map((r, i) => (i === index ? e.target.value : r)))}
                          placeholder="e.g. 1-5 or 8-12 or 2, 5, 9-12"
                          disabled={busy}
                          autoComplete="off"
                          spellCheck={false}
                          error={validatedRanges.errors[index] || undefined}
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
                  </div>
                )}

                {mode === "every" && (
                  <Input
                    type="number"
                    min={1}
                    max={pageCount ?? undefined}
                    step={1}
                    label="Pages per file"
                    value={everyN}
                    onChange={(e) => setEveryN(e.target.value)}
                    disabled={busy}
                    wrapperClassName="max-w-xs"
                    hint={
                      pageCount && everyValue >= 1
                        ? `Creates ${Math.ceil(pageCount / Math.floor(everyValue))} files from ${pageCount} pages.`
                        : "Each output file will contain this many pages."
                    }
                    error={
                      !Number.isInteger(everyValue) || everyValue < 1
                        ? "Enter a whole number of 1 or more."
                        : undefined
                    }
                  />
                )}

                {mode === "selected" && (
                  <ChoiceGroup
                    legend="Selected pages output"
                    value={selectedOutput}
                    onChange={setSelectedOutput}
                    disabled={busy}
                    columnsClassName="sm:grid-cols-2"
                    options={[
                      {
                        value: "separate",
                        label: "One PDF per page",
                        description: "Each selected page becomes its own file.",
                      },
                      {
                        value: "grouped",
                        label: "One PDF with all selected",
                        description: "Combine the selection into a single file.",
                      },
                    ]}
                  />
                )}

                <div className="space-y-2">
                  <h2 className="text-sm font-bold tracking-wide text-navy uppercase">
                    {mode === "selected" || mode === "ranges" ? "Select pages" : "Page preview"}
                  </h2>
                  <PageSelectionPanel
                    file={file}
                    selection={selection}
                    disabled={busy}
                    previewOnly={mode === "single" || mode === "every"}
                    label="Quick select (syncs with thumbnails)"
                    hint="Click thumbnails or type ranges like 1-5, 8-12. Use All / Odd / Even shortcuts."
                    onPreviewError={handlePreviewError}
                  />
                </div>

                {planned.length > 0 && (
                  <div className="rounded-2xl border border-border bg-white p-4 shadow-soft">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-bold tracking-wide text-navy uppercase">
                        Planned outputs ({planned.length})
                      </h2>
                      <p className="text-xs text-muted">Preview of files that will be created</p>
                    </div>
                    <ul className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
                      {planned.slice(0, 40).map((part) => (
                        <li
                          key={part.id}
                          className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-navy-soft"
                        >
                          <span className="font-semibold text-navy">{part.label}</span>
                          <span className="mt-0.5 block text-xs text-muted">
                            {part.pageIndexes.length} {part.pageIndexes.length === 1 ? "page" : "pages"}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {planned.length > 40 && (
                      <p className="mt-2 text-xs text-muted">Showing first 40 of {planned.length} outputs.</p>
                    )}
                  </div>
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
          successMessage={`${formatBytes(totalSize)} total. Download individually or as a ZIP.`}
          actions={
            <ResultButtons
              onReset={reset}
              resetLabel="Split another PDF"
              onDownload={
                parts.length > 1
                  ? () => {
                      void downloadZip();
                    }
                  : () => downloadBlob(parts[0].blob, parts[0].filename)
              }
              downloadLabel={
                parts.length > 1 ? (zipping ? "Building ZIP…" : "Download all as ZIP") : "Download PDF"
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
            <ul aria-label="Split files" className="divide-y divide-border rounded-xl border border-border bg-white">
              {parts.map((part) => (
                <li key={part.filename} className="flex flex-wrap items-center gap-3 p-3">
                  <FileArchive className="size-5 shrink-0 text-blue" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy" title={part.filename}>
                      {part.filename}
                    </p>
                    <p className="text-xs text-muted">
                      Pages {part.label} · {formatBytes(part.blob.size)}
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
                <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Preview · first result</h2>
                <PdfPreview file={parts[0].blob} maxPages={12} thumbnailWidth={140} />
              </div>
            )}
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button
              size="lg"
              onClick={handleSplit}
              loading={busy}
              disabled={!settingsValid}
              leftIcon={<Scissors className="size-5" aria-hidden="true" />}
              className="bg-blue hover:bg-blue-dark"
            >
              Split PDF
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
        )}
      </div>
    </ToolShell>
  );
}

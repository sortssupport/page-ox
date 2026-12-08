"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckSquare, RotateCcw, RotateCw, Square } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  getPageRotations,
  normalizeRotation,
  orientationLabel,
  rotatePdf,
  type RotateAngle,
} from "@/lib/pdf/rotate";
import type { PdfResult } from "@/lib/pdf/types";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { usePdfThumbnails } from "@/hooks/usePdfThumbnails";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/tools/ChoiceGroup";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageTile, TileButton } from "@/components/tools/PageTile";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("rotate-pdf")!;

type BulkAngle = RotateAngle;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [originalRotations, setOriginalRotations] = useState<(0 | 90 | 180 | 270)[]>([]);
  const [pending, setPending] = useState<Record<number, number>>({});
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkAngle, setBulkAngle] = useState<BulkAngle>(90);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const [appliedSummary, setAppliedSummary] = useState<string>("");
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;

  const thumbs = usePdfThumbnails(file && !loadError ? file : null, {
    width: 160,
    maxPages: 200,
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

  const pageCount = thumbs.total ?? originalRotations.length;

  useEffect(() => {
    // Rotations are cleared wherever the file changes (updateFiles / reset).
    if (!file) return;
    let cancelled = false;
    void getPageRotations(file)
      .then((rots) => {
        if (!cancelled) setOriginalRotations(rots);
      })
      .catch((error) => {
        if (cancelled) return;
        if (isPdfLoadError(error) && (error.code === "encrypted" || error.code === "password-required")) {
          setLoadError("This PDF is password-protected and cannot be rotated until unlocked.");
        } else if (isPdfLoadError(error) && (error.code === "corrupted" || error.code === "not-a-pdf")) {
          setLoadError("This file is corrupted or not a valid PDF.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const changedCount = useMemo(
    () => Object.values(pending).filter((d) => normalizeRotation(d) !== 0).length,
    [pending],
  );

  function pendingDelta(index: number): number {
    return pending[index] ?? 0;
  }

  function previewAngle(index: number): number {
    const base = originalRotations[index] ?? 0;
    return normalizeRotation(base + pendingDelta(index));
  }

  function setDelta(index: number, delta: number) {
    setPending((prev) => {
      const next = { ...prev, [index]: normalizeRotation(delta) };
      if (next[index] === 0) delete next[index];
      return next;
    });
  }

  function bump(index: number, step: 90 | -90) {
    setDelta(index, pendingDelta(index) + step);
  }

  function toggleSelect(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(Array.from({ length: pageCount }, (_, i) => i)));
  }

  function clearSelection() {
    setSelected(new Set());
  }

  function rotateSelected(step: 90 | -90 | 180) {
    const targets = selected.size > 0 ? [...selected] : Array.from({ length: pageCount }, (_, i) => i);
    setPending((prev) => {
      const next = { ...prev };
      for (const i of targets) {
        const value = normalizeRotation((next[i] ?? 0) + step);
        if (value === 0) delete next[i];
        else next[i] = value;
      }
      return next;
    });
  }

  function rotateAllByBulk() {
    const step = bulkAngle;
    setPending((prev) => {
      const next = { ...prev };
      for (let i = 0; i < pageCount; i++) {
        const value = normalizeRotation((next[i] ?? 0) + step);
        if (value === 0) delete next[i];
        else next[i] = value;
      }
      return next;
    });
  }

  function resetPending() {
    setPending({});
  }

  function updateFiles(next: File[]) {
    setFiles(next);
    setPending({});
    setSelected(new Set());
    setLoadError(null);
    setResult(null);
    setOriginalRotations([]);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  async function handleApply() {
    if (!file || changedCount === 0) return;
    const perPage: Record<number, number> = {};
    for (const [key, value] of Object.entries(pending)) {
      const delta = normalizeRotation(value);
      if (delta !== 0) perPage[Number(key)] = delta;
    }
    const output = await proc.run(async () => {
      proc.setProgress(20, "Applying permanent rotation…");
      const rotated = await rotatePdf(file, { perPage });
      proc.setProgress(90, "Saving PDF…");
      return rotated;
    });
    if (output) {
      setResult(output);
      setAppliedSummary(
        `Updated ${Object.keys(perPage).length} ${Object.keys(perPage).length === 1 ? "page" : "pages"} permanently in the PDF.`,
      );
    }
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setPending({});
    setSelected(new Set());
    setResult(null);
    setLoadError(null);
    setOriginalRotations([]);
    setAppliedSummary("");
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Rotate PDF"
          intro="Fix sideways or upside-down pages permanently. Rotate individual pages, a selection, or the whole document — then download a PDF whose /Rotate values are written with pdf-lib, not just a preview trick."
          steps={[
            "Upload a PDF. Thumbnails render with PDF.js so you can see each page’s current orientation.",
            "Use the arrows on each card to rotate that page 90° left or right, or select pages and apply a bulk turn.",
            "Preview updates instantly on the thumbnails. Orientation labels show 0°, 90°, 180° or 270°.",
            "Press Apply rotation to write the change into the PDF, then download the corrected file.",
          ]}
          tips={[
            "Pending turns are preview-only until you press Apply. That keeps page order and content intact.",
            "90° clockwise and 90° counter-clockwise map to 90 and 270 in the PDF. 180 flips upside-down pages.",
            "Encrypted PDFs must be unlocked before rotating. Corrupted files are rejected with a clear message.",
            "Need mixed orientations? Rotate each page individually — only changed pages are rewritten.",
          ]}
          faqs={[
            {
              question: "Is the rotation only a preview?",
              answer:
                "No. Apply rotation writes a permanent page /Rotate value with pdf-lib. Download that file and open it in any PDF viewer to confirm.",
            },
            {
              question: "Does rotating reduce quality?",
              answer:
                "No. Content is not re-rendered. Only the page orientation flag changes, so text stays sharp and searchable.",
            },
            {
              question: "Can I rotate one page?",
              answer: "Yes. Use the left/right buttons on that page’s thumbnail card.",
            },
            {
              question: "What about password-protected files?",
              answer: "Remove the password in another app first, then upload the unlocked PDF here.",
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
                <div className="rounded-2xl border border-border bg-surface p-4 space-y-4">
                  <ChoiceGroup
                    legend="Bulk rotation amount"
                    value={bulkAngle}
                    onChange={setBulkAngle}
                    disabled={busy}
                    options={[
                      { value: 90, label: "90° right", description: "Clockwise." },
                      { value: 180, label: "180°", description: "Upside down." },
                      { value: 270, label: "90° left", description: "Counter-clockwise." },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || pageCount === 0}
                      onClick={rotateAllByBulk}
                      leftIcon={<RotateCw className="size-4" aria-hidden="true" />}
                    >
                      Rotate all pages
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || selected.size === 0}
                      onClick={() => rotateSelected(bulkAngle === 270 ? -90 : (bulkAngle as 90 | 180))}
                      leftIcon={<RotateCw className="size-4" aria-hidden="true" />}
                    >
                      Rotate selected ({selected.size})
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || selected.size === pageCount}
                      onClick={selectAll}
                      leftIcon={<CheckSquare className="size-4" aria-hidden="true" />}
                    >
                      Select all
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || selected.size === 0}
                      onClick={clearSelection}
                      leftIcon={<Square className="size-4" aria-hidden="true" />}
                    >
                      Clear selection
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy || changedCount === 0} onClick={resetPending}>
                      Reset preview
                    </Button>
                  </div>

                  <p className="text-sm text-muted">
                    {pageCount} {pageCount === 1 ? "page" : "pages"}
                    {changedCount > 0 && (
                      <>
                        {" · "}
                        <span className="font-semibold text-navy">
                          {changedCount} pending {changedCount === 1 ? "change" : "changes"}
                        </span>
                      </>
                    )}
                    {" · "}
                    Use card buttons for individual pages. Preview updates before you save.
                  </p>
                </div>

                {thumbs.loading && pageCount === 0 && (
                  <p className="text-sm text-muted">Rendering page thumbnails…</p>
                )}
                {thumbs.error && <Alert variant="error">{thumbs.error}</Alert>}

                <ul
                  aria-label="PDF pages"
                  className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
                >
                  {Array.from({ length: pageCount }, (_, index) => {
                    const isSelected = selected.has(index);
                    const delta = pendingDelta(index);
                    const final = previewAngle(index);
                    return (
                      <li key={index} className={isSelected ? "ring-2 ring-blue ring-offset-2 rounded-xl" : undefined}>
                        <PageTile
                          pageIndex={index}
                          url={thumbs.urlFor(index)}
                          rotation={delta}
                          position={index + 1}
                          actions={
                            <>
                              <TileButton
                                label={`Rotate page ${index + 1} counter-clockwise`}
                                onClick={() => bump(index, -90)}
                                disabled={busy}
                              >
                                <RotateCcw className="size-3.5" aria-hidden="true" />
                              </TileButton>
                              <TileButton
                                label={`Rotate page ${index + 1} clockwise`}
                                onClick={() => bump(index, 90)}
                                disabled={busy}
                              >
                                <RotateCw className="size-3.5" aria-hidden="true" />
                              </TileButton>
                              <TileButton
                                label={isSelected ? `Deselect page ${index + 1}` : `Select page ${index + 1}`}
                                onClick={() => toggleSelect(index)}
                                disabled={busy}
                              >
                                {isSelected ? (
                                  <CheckSquare className="size-3.5" aria-hidden="true" />
                                ) : (
                                  <Square className="size-3.5" aria-hidden="true" />
                                )}
                              </TileButton>
                            </>
                          }
                        />
                        <p className="mt-1.5 text-center text-[11px] font-medium text-muted">
                          {orientationLabel(final)}
                          {delta !== 0 && (
                            <span className="text-blue"> · pending {normalizeRotation(delta)}°</span>
                          )}
                        </p>
                      </li>
                    );
                  })}
                </ul>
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
          successTitle="Rotation saved to the PDF"
          successMessage={
            result && (
              <>
                {appliedSummary} File size {formatBytes(result.blob.size)}.
              </>
            )
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() =>
                  downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-rotated.pdf`)
                }
                downloadLabel="Download rotated PDF"
                onReset={reset}
                resetLabel="Rotate another PDF"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold tracking-wide text-navy uppercase">
              Downloaded file preview (permanent rotation)
            </h2>
            <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button
              size="lg"
              onClick={handleApply}
              loading={busy}
              disabled={!file || !!loadError || changedCount === 0}
              leftIcon={<RotateCw className="size-5" aria-hidden="true" />}
              className="bg-blue hover:bg-blue-dark"
            >
              Apply rotation
            </Button>
            {file && !busy && (
              <Button variant="outline" size="lg" onClick={reset}>
                Clear
              </Button>
            )}
            {changedCount === 0 && file && !loadError && (
              <p className="text-sm text-muted">Rotate at least one page to enable Apply.</p>
            )}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

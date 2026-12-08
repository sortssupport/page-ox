"use client";

import { useState } from "react";
import { MessageSquareOff } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  listPdfAnnotations,
  removePdfAnnotations,
  type PdfAnnotation,
} from "@/lib/pdf/removeAnnotations";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("remove-pdf-annotations")!;

interface RemovalResult {
  blob: Blob;
  pageCount: number;
  removedCount: number;
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loadingList, setLoadingList] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<RemovalResult | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = loadingList || proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const allSelected = annotations.length > 0 && selected.size === annotations.length;

  async function updateFiles(next: File[]) {
    setFiles(next);
    setAnnotations([]);
    setSelected(new Set());
    setLoadError(null);
    setResult(null);
    proc.reset();
    const nextFile = next[0];
    if (!nextFile) return;
    setLoadingList(true);
    try {
      const listed = await listPdfAnnotations(nextFile);
      setAnnotations(listed.annotations);
      setSelected(new Set(listed.annotations.map((annotation) => annotation.id)));
    } catch (error) {
      handleLoadError(error);
    } finally {
      setLoadingList(false);
    }
  }

  function handleLoadError(error: unknown) {
    if (isPdfLoadError(error)) {
      if (error.code === "encrypted" || error.code === "password-required" || error.code === "incorrect-password") {
        setLoadError("This PDF is password-protected. Remove its password before deleting annotations.");
        return;
      }
      if (error.code === "corrupted" || error.code === "not-a-pdf") {
        setLoadError("This file is corrupted or not a valid PDF.");
        return;
      }
    }
    setLoadError(getErrorMessage(error, "Could not inspect this PDF."));
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(annotations.map((annotation) => annotation.id)));
  }

  async function handleRemove() {
    if (!file || selected.size === 0) return;
    const output = await proc.run((signal) =>
      removePdfAnnotations(file, {
        annotationIds: Array.from(selected),
        signal,
        onProgress: (progress, message) => proc.setProgress(progress, message),
      }),
    );
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setAnnotations([]);
    setSelected(new Set());
    setLoadError(null);
    setResult(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Remove PDF Annotations"
          intro="Inspect each page's /Annots array, choose comments or markup to remove, and save a clean PDF without touching underlying text or page content streams."
          steps={[
            "Upload an unencrypted PDF. Annotation dictionaries are listed by page and subtype.",
            "Use Select all or choose individual highlights, notes, links, stamps and other entries.",
            "Review note text where the annotation stores a readable Contents value.",
            "Remove the selection and download the cleaned PDF.",
          ]}
          tips={[
            "Link annotations are included; removing them leaves visible page text but disables the clickable area.",
            "Form widgets are annotations too. Removing them can make form fields disappear or stop working.",
            "Keep the original file until you verify the cleaned result in your preferred PDF reader.",
          ]}
          faqs={[
            {
              question: "Does this delete PDF text?",
              answer:
                "No. The tool changes only page /Annots arrays. It does not delete or rewrite the page's underlying content streams.",
            },
            {
              question: "Which types are supported?",
              answer:
                "All entries in the page /Annots array can be removed, including Highlight, Text, Link, FreeText, Stamp, Ink, shapes, Redact, Popup and Widget. Unknown custom subtypes are listed by their raw subtype name.",
            },
            {
              question: "What is not removed?",
              answer:
                "Markup already flattened into page content, ordinary drawings, comments stored outside /Annots, and reader-specific cloud data are not annotations this tool can remove.",
            },
            {
              question: "Can I restore removed annotations?",
              answer: "The tool creates a cleaned copy and does not change your original file. Keep the original if you may need its annotations later.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}

        {loadingList && <Alert variant="info" title="Scanning annotations">Inspecting page annotation arrays…</Alert>}
        {loadError && <Alert variant="warning" title="Could not read this PDF">{loadError}</Alert>}

        {!done && file && !loadError && !loadingList && (
          <>
            <PdfPreview file={file} maxPages={10} thumbnailWidth={115} onError={handleLoadError} />

            {annotations.length === 0 ? (
              <Alert variant="info" title="No annotations detected">
                This PDF has no readable entries in its page annotation arrays. Flattened marks may be part of page content.
              </Alert>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-navy">Detected annotations</h2>
                    <p className="text-sm text-muted">{selected.size} of {annotations.length} selected</p>
                  </div>
                  <Button variant="outline" onClick={toggleAll} disabled={busy}>
                    {allSelected ? "Clear selection" : "Select all"}
                  </Button>
                </div>

                <div className="max-h-[32rem] space-y-2 overflow-auto rounded-2xl border border-border p-2">
                  {annotations.map((annotation) => (
                    <label
                      key={annotation.id}
                      className="flex cursor-pointer gap-3 rounded-xl border border-transparent p-3 hover:border-border hover:bg-surface"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(annotation.id)}
                        onChange={() => toggle(annotation.id)}
                        disabled={busy}
                        className="mt-1 size-4 shrink-0 accent-blue"
                      />
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-navy">{annotation.type}</span>
                          <span className="rounded-full bg-blue-soft px-2 py-0.5 text-xs font-medium text-blue">
                            Page {annotation.page}
                          </span>
                          {annotation.author && <span className="text-xs text-muted">by {annotation.author}</span>}
                        </span>
                        <span className="mt-1 block text-sm text-navy-soft">
                          {annotation.contents
                            ? annotation.contents.slice(0, 240)
                            : "No readable note text; visual annotation or interactive region."}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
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
          successTitle="Annotations removed!"
          successMessage={
            result &&
            `${result.removedCount} annotation${result.removedCount === 1 ? "" : "s"} removed · ${formatBytes(result.blob.size)}`
          }
          actions={result && (
            <ResultButtons
              onDownload={() =>
                downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-without-annotations.pdf`)
              }
              downloadLabel="Download cleaned PDF"
              onReset={reset}
              resetLabel="Clean another PDF"
            />
          )}
        />

        {done && result && (
          <div className="space-y-3">
            <Alert variant="info" title="Underlying content preserved">
              Only annotation references were removed. Page text, images, vectors and content streams remain intact.
            </Alert>
            <PdfPreview file={result.blob} maxPages={20} thumbnailWidth={120} />
          </div>
        )}

        {!done && annotations.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <Button
              size="lg"
              onClick={handleRemove}
              loading={proc.status === "processing"}
              disabled={busy || selected.size === 0}
              leftIcon={<MessageSquareOff className="size-5" aria-hidden="true" />}
            >
              Remove selected annotations
            </Button>
            {proc.status === "processing" && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

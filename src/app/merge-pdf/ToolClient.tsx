"use client";

import { useState } from "react";
import { Eraser, Merge } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { mergePdfs } from "@/lib/pdf/merge";
import { downloadBlob, formatBytes } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FileUploader } from "@/components/tools/FileUploader";
import {
  MergeDocumentList,
  docsStillLoading,
  hasDocErrors,
  sumPageCounts,
  type MergeDocMeta,
} from "@/components/tools/MergeDocumentList";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("merge-pdf")!;
const OUTPUT_NAME = "merged.pdf";

interface MergeResult {
  blob: Blob;
  pageCount: number;
  fileCount: number;
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [meta, setMeta] = useState<Record<string, MergeDocMeta>>({});
  const [result, setResult] = useState<MergeResult | null>(null);
  const proc = useToolProcess();

  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  const totalPages = sumPageCounts(meta, files);
  const blocked = hasDocErrors(meta, files) || docsStillLoading(meta, files);
  const canMerge = files.length >= 2 && !blocked && !busy;

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  async function handleMerge() {
    if (!canMerge) return;
    const output = await proc.run(async (signal) => {
      const merged = await mergePdfs(files, {
        signal,
        onProgress: (percent, message) => proc.setProgress(percent, message),
      });
      return { ...merged, fileCount: files.length };
    });
    if (output) setResult(output);
  }

  function clearAll() {
    proc.reset();
    setFiles([]);
    setMeta({});
    setResult(null);
  }

  function mergeAnother() {
    clearAll();
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Merge PDF"
          intro="Combine multiple PDF files into one document in the order you choose. Processing happens entirely in your browser — your files are never uploaded."
          steps={[
            "Upload two or more PDF files with drag-and-drop or Browse files.",
            "Review each card: filename, size, page count and a first-page preview. Drag cards (or use arrows) to set the merge order.",
            "Remove any document you do not need, then press Merge PDF.",
            "Download the merged PDF, or clear everything and merge another set.",
          ]}
          tips={[
            "The first card in the list becomes the opening pages of the merged file.",
            "Password-protected PDFs cannot be merged until the password is removed.",
            "Corrupted or non-PDF files are flagged on their card so you can remove them before merging.",
            "Need only some pages from a file? Extract those pages first, then merge the smaller PDF.",
          ]}
          faqs={[
            {
              question: "How many PDFs can I merge at once?",
              answer:
                "Up to 50 files, each up to 50 MB. Very large batches depend on available browser memory because everything runs on your device.",
            },
            {
              question: "Are my PDFs uploaded to a server?",
              answer:
                "No. Merge PDF runs locally in your browser with pdf-lib. Your documents never leave your device.",
            },
            {
              question: "What happens to bookmarks and form fields?",
              answer:
                "Page content, images and fonts are preserved. Document-level bookmarks and interactive form data may not carry over into the new file.",
            },
            {
              question: "Can I change the order after uploading?",
              answer: "Yes. Drag document cards or use the up/down arrows before pressing Merge PDF.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <FileUploader
              tool={tool}
              value={files}
              onChange={updateFiles}
              hideFileList
              disabled={busy}
              title="Drag and drop PDF files here"
              description="PDF · up to 50 MB each · up to 50 files"
            />

            <MergeDocumentList files={files} onChange={updateFiles} disabled={busy} onMetaChange={setMeta} />

            {files.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
                <p className="text-muted">
                  <span className="font-semibold text-navy">{files.length}</span>{" "}
                  {files.length === 1 ? "file" : "files"}
                  {" · "}
                  <span className="font-semibold text-navy">{formatBytes(totalSize)}</span>
                  {totalPages > 0 && (
                    <>
                      {" · "}
                      <span className="font-semibold text-navy">
                        {totalPages} {totalPages === 1 ? "page" : "pages"}
                      </span>{" "}
                      total
                    </>
                  )}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAll}
                  disabled={busy}
                  leftIcon={<Eraser className="size-4" aria-hidden="true" />}
                >
                  Clear all
                </Button>
              </div>
            )}

            {files.length === 1 && <Alert variant="info">Add at least one more PDF to merge.</Alert>}
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Your PDFs are merged!"
          successMessage={
            result && (
              <>
                Combined {result.fileCount} files into {result.pageCount}{" "}
                {result.pageCount === 1 ? "page" : "pages"} ({formatBytes(result.blob.size)}).
              </>
            )
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() => downloadBlob(result.blob, OUTPUT_NAME)}
                downloadLabel="Download merged PDF"
                onReset={mergeAnother}
                resetLabel="Merge another"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Merged preview</h2>
            <PdfPreview file={result.blob} maxPages={24} thumbnailWidth={150} />
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button
              size="lg"
              onClick={handleMerge}
              loading={busy}
              disabled={!canMerge}
              leftIcon={<Merge className="size-5" aria-hidden="true" />}
              className="min-w-[10rem] bg-blue hover:bg-blue-dark"
            >
              Merge PDF
            </Button>
            {busy && (
              <Button variant="outline" size="lg" onClick={proc.abort}>
                Cancel
              </Button>
            )}
            {files.length > 0 && !busy && (
              <Button variant="outline" size="lg" onClick={clearAll}>
                Clear all
              </Button>
            )}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

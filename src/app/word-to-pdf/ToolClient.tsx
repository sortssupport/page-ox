"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  wordToPdf,
  WORD_TO_PDF_LIMITATIONS,
  WORD_TO_PDF_NOTE,
  type WordToPdfBatchResult,
} from "@/lib/pdf/wordToPdf";
import { downloadBlob, formatBytes, getExtension } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("word-to-pdf")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<WordToPdfBatchResult | null>(null);
  const proc = useToolProcess();

  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  const invalid = files.find((f) => getExtension(f.name) !== ".docx");

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  async function handleConvert() {
    if (files.length === 0 || invalid) return;
    const output = await proc.run(async (signal) =>
      wordToPdf(files, {
        signal,
        onProgress: (p, m) => proc.setProgress(p, m),
      }),
    );
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
  }

  function downloadResult() {
    if (!result) return;
    if (result.archive) {
      downloadBlob(result.archive.blob, result.archive.filename);
      return;
    }
    const pdf = result.files[0];
    if (pdf) downloadBlob(pdf.blob, pdf.filename);
  }

  const previewBlob = result?.files[0]?.blob ?? null;
  const successLabel = result?.archive
    ? `${files.length} PDFs packed as ZIP (${formatBytes(result.archive.blob.size)}).`
    : result?.files[0]
      ? `${formatBytes(result.files[0].blob.size)} via ${result.engine}.`
      : undefined;

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Word to PDF"
          intro="Convert .docx files to PDF entirely in your browser. Your document never leaves your device; complex Word layouts may need minor adjustments."
          steps={[
            "Upload one or more .docx files. Filenames and sizes appear so you can confirm the right documents.",
            "Press Convert. Mammoth extracts the document structure and jsPDF renders it locally.",
            "Preview the PDF (single file) and download. Multiple files arrive as a ZIP of PDFs.",
          ]}
          tips={[
            "Headings, text, lists, tables and embedded images are supported; compare the result with your original.",
            "The PDF uses browser-available fonts, so typography can differ from Microsoft Word.",
            "Password-protected and legacy .doc files are rejected with a clear error — re-save as .docx first.",
            "Documents are limited to 40 MB each and 50 MB combined per conversion.",
          ]}
          faqs={[
            {
              question: "Are my documents uploaded?",
              answer:
                "No. Mammoth and jsPDF process the DOCX in your browser. Your document is not sent to PageOx or a conversion service.",
            },
            {
              question: "Will the PDF match Word exactly?",
              answer:
                "Not always. Text, headings, lists, tables and images are rendered from the document structure, but complex layouts, embedded objects, page breaks and fonts may differ.",
            },
            {
              question: "Which Word formats are supported?",
              answer:
                "Only .docx (Office Open XML) documents are supported. Open legacy .doc files in Word and save them as .docx first.",
            },
            {
              question: "Can I convert multiple documents?",
              answer:
                "Yes. Convert up to 10 documents in one batch; each PDF is included in a ZIP download.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <Alert variant="info" title="Private browser conversion">
              {WORD_TO_PDF_NOTE}
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                {WORD_TO_PDF_LIMITATIONS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Alert>

            <FileUploader
              tool={tool}
              value={files}
              onChange={updateFiles}
              disabled={busy}
              title="Drop Word documents here"
              description="DOCX only — up to 10 files, 40 MB each. Legacy .doc must be re-saved as .docx."
            />

            {invalid && (
              <Alert variant="warning" title="Unsupported file type">
                “{invalid.name}” is not a .docx file. Only Office Open XML Word documents are accepted.
              </Alert>
            )}

            {files.length > 0 && !invalid && (
              <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-soft">
                <div className="border-b border-border bg-surface px-4 py-2.5">
                  <p className="text-sm font-semibold text-navy">
                    {files.length} {files.length === 1 ? "document" : "documents"} · {formatBytes(totalSize)}
                  </p>
                </div>
                <ul className="divide-y divide-border">
                  {files.map((file) => (
                    <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-3 px-4 py-3">
                      <FileText className="size-5 shrink-0 text-blue" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-navy" title={file.name}>
                          {file.name}
                        </p>
                        <p className="text-xs text-muted">
                          {formatBytes(file.size)} · {getExtension(file.name).toUpperCase() || "FILE"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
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
          successTitle="Your PDF is ready!"
          successMessage={successLabel}
          actions={
            result && (
              <ResultButtons
                onDownload={downloadResult}
                downloadLabel={result.archive ? "Download ZIP" : "Download PDF"}
                onReset={reset}
                resetLabel="Convert more documents"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-4">
            <Alert variant="info" title="Conversion notes">
              {result.note}
            </Alert>
            {previewBlob ? (
              <PdfPreview file={previewBlob} maxPages={30} thumbnailWidth={150} />
            ) : (
              <Alert variant="info" title="ZIP download">
                Multiple documents were converted. Download the ZIP to open each PDF. Preview is shown for single-file
                conversions.
              </Alert>
            )}
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={handleConvert}
              loading={busy}
              disabled={files.length === 0 || Boolean(invalid) || busy}
              leftIcon={<FileText className="size-5" aria-hidden="true" />}
            >
              Convert to PDF
            </Button>
            {busy && (
              <Button variant="outline" size="lg" onClick={proc.abort}>
                Cancel
              </Button>
            )}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

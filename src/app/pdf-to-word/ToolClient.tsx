"use client";

import { useState } from "react";
import { FileType } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  pdfToWord,
  PDF_TO_WORD_LIMITATIONS,
  PDF_TO_WORD_NOTE,
  type PdfToWordResult,
} from "@/lib/pdf/pdfToWord";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("pdf-to-word")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ocr, setOcr] = useState(false);
  const [extractImages, setExtractImages] = useState(true);
  const [result, setResult] = useState<PdfToWordResult | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;

  function updateFiles(next: File[]) {
    setFiles(next);
    setNeedsPassword(false);
    setPassword("");
    setLoadError(null);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  function handlePreviewError(error: unknown) {
    if (isPdfLoadError(error)) {
      if (error.code === "password-required" || error.code === "encrypted") {
        setNeedsPassword(true);
        setLoadError(null);
        return;
      }
      if (error.code === "corrupted" || error.code === "not-a-pdf") {
        setLoadError("This file is corrupted or not a valid PDF.");
        return;
      }
    }
    setLoadError(getErrorMessage(error, "Could not open this PDF."));
  }

  async function handleConvert() {
    if (!file || loadError) return;
    const output = await proc.run(async (signal) => {
      try {
        return await pdfToWord(file, {
          password: password || undefined,
          ocr,
          extractImages,
          signal,
          onProgress: (p, m) => proc.setProgress(p, m),
        });
      } catch (error) {
        if (isPdfLoadError(error) && (error.code === "password-required" || error.code === "incorrect-password")) {
          setNeedsPassword(true);
        }
        throw error;
      }
    });
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
  }

  const scannedHint = !!result && result.textPageCount === 0 && result.imageCount > 0;

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="PDF to Word"
          intro="Turn selectable PDF text into an editable Word document. We rebuild paragraphs, headings and lists, pull in images when possible, and ship a real .docx — not a renamed text file."
          steps={[
            "Upload a PDF and check the preview. If you can select text in a reader, conversion will work best.",
            "Optionally enable OCR for scanned pages, and keep image extraction on to embed pictures in the DOCX.",
            "Press Convert to Word. Progress shows reading, OCR (if enabled), and packaging.",
            "Download the .docx and open it in Word, Google Docs, LibreOffice or Pages.",
          ]}
          tips={[
            "Complex tables, multi-column layouts and exact positioning will not match the PDF perfectly — plan to tidy those in Word.",
            "Scanned PDFs need OCR. Enable the OCR option here, or preprocess with a dedicated OCR tool.",
            "Password-protected PDFs prompt for a password; corrupted files are rejected with a clear error.",
            "The download is a genuine Office Open XML package produced by the docx library.",
          ]}
          faqs={[
            {
              question: "Is the download a real Word file?",
              answer:
                "Yes. It is a .docx (OOXML ZIP) built with the docx library — paragraphs, headings, lists and embedded images — not a .txt renamed to .docx.",
            },
            {
              question: "Will tables and columns look perfect?",
              answer:
                "Usually not. Text order and basic formatting are preserved; complex tables, columns and floating layouts often need manual cleanup.",
            },
            {
              question: "What about scanned PDFs?",
              answer:
                "Scans have no selectable text. Turn on OCR to attempt recognition, or run a dedicated OCR tool first for better accuracy.",
            },
            {
              question: "Is conversion private?",
              answer: "Yes. Extraction and DOCX packaging run in your browser. Nothing is uploaded for this tool.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />

            <Alert variant="warning" title="Layout limitations">
              {PDF_TO_WORD_NOTE}
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                {PDF_TO_WORD_LIMITATIONS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Alert>

            {loadError && (
              <Alert variant="warning" title="Could not read this PDF">
                {loadError}
              </Alert>
            )}

            {file && !loadError && (
              <>
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-navy-soft">
                    <input
                      type="checkbox"
                      checked={ocr}
                      onChange={(e) => setOcr(e.target.checked)}
                      disabled={busy}
                      className="mt-0.5 size-4 accent-blue"
                    />
                    <span>
                      <span className="font-semibold text-navy">OCR scanned pages</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        Uses Tesseract.js on pages with no selectable text. Slower; proofread the result.
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 text-sm text-navy-soft">
                    <input
                      type="checkbox"
                      checked={extractImages}
                      onChange={(e) => setExtractImages(e.target.checked)}
                      disabled={busy}
                      className="mt-0.5 size-4 accent-blue"
                    />
                    <span>
                      <span className="font-semibold text-navy">Extract images</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        Embed decoded raster images into the Word file when possible.
                      </span>
                    </span>
                  </label>
                </div>

                {needsPassword ? (
                  <Input
                    type="password"
                    label="PDF password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    autoComplete="off"
                    hint="This PDF is protected. Enter its password to convert it."
                    wrapperClassName="max-w-sm"
                  />
                ) : (
                  <PdfPreview
                    file={file}
                    maxPages={12}
                    thumbnailWidth={120}
                    onError={handlePreviewError}
                  />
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
          successTitle="Your Word document is ready!"
          successMessage={
            result &&
            `${result.textPageCount} of ${result.pageCount} pages with text` +
              (result.imageCount ? ` · ${result.imageCount} image${result.imageCount === 1 ? "" : "s"}` : "") +
              ` · ${formatBytes(result.blob.size)} DOCX`
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() =>
                  downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}.docx`)
                }
                downloadLabel="Download DOCX"
                onReset={reset}
                resetLabel="Convert another PDF"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-4">
            {scannedHint && (
              <Alert variant="warning" title="Mostly images / little text">
                This PDF had little selectable text. Images were kept where possible. For editable wording on scans,
                convert again with OCR enabled.
              </Alert>
            )}
            {result.ocrPages.length > 0 && (
              <Alert variant="info" title="OCR was used">
                Page {result.ocrPages.join(", ")} used OCR. Check spelling and line breaks on those pages.
              </Alert>
            )}
            {result.emptyPages.length > 0 && (
              <Alert variant="warning" title="Some pages were empty">
                Page {result.emptyPages.join(", ")} had no usable text or images after conversion.
              </Alert>
            )}
            {result.warnings.length > 0 && (
              <Alert variant="warning" title="Warnings">
                <ul className="list-inside list-disc space-y-0.5">
                  {Array.from(new Set(result.warnings)).map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </Alert>
            )}
            <Alert variant="info" title="Conversion notes">
              {result.note}
            </Alert>
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={handleConvert}
              loading={busy}
              disabled={!file || Boolean(loadError) || (needsPassword && !password) || busy}
              leftIcon={<FileType className="size-5" aria-hidden="true" />}
            >
              Convert to Word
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

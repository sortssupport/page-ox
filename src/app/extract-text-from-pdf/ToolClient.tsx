"use client";

import { useMemo, useState } from "react";
import { Download, FileSearch } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { extractTextFromPdf, type ExtractTextResult } from "@/lib/pdf/extractText";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { usePageSelection } from "@/hooks/usePageSelection";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageSelectionPanel } from "@/components/tools/PageSelectionPanel";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("extract-text-from-pdf")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ocr, setOcr] = useState(false);
  const [result, setResult] = useState<ExtractTextResult | null>(null);
  const selection = usePageSelection();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const extractAll = selection.selected.length === 0 && !selection.error;
  const canExtract = Boolean(file) && !loadError && !selection.error && (!needsPassword || Boolean(password));
  const selectionSummary = useMemo(() => {
    if (!selection.pageCount) return "";
    return extractAll ? `All ${selection.pageCount} pages` : `${selection.selected.length} of ${selection.pageCount} pages`;
  }, [extractAll, selection.pageCount, selection.selected.length]);

  function updateFiles(next: File[]) {
    setFiles(next);
    selection.clear();
    setPassword("");
    setNeedsPassword(false);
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

  async function handleExtract() {
    if (!file || !canExtract) return;
    const output = await proc.run(async (signal) => {
      try {
        return await extractTextFromPdf(file, {
          pages: extractAll ? undefined : selection.selected,
          password: password || undefined,
          ocr,
          signal,
          onProgress: (progress, message) => proc.setProgress(progress, message),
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
    selection.clear();
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
    setResult(null);
  }

  const baseName = file ? getBaseName(file.name) : "extracted-text";

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Extract Text from PDF"
          intro="Pull selectable text from chosen PDF pages, preserve useful line and paragraph breaks, and download the result as TXT or a genuine DOCX."
          steps={[
            "Upload a PDF and choose pages, or leave the selection empty for the whole document.",
            "Enable OCR if the file contains scans or pages with little selectable text.",
            "Extract and review the text preview in page order.",
            "Download plain TXT or an editable DOCX.",
          ]}
          tips={[
            "Selectable text is faster and more accurate than OCR.",
            "OCR runs only on pages with very little native text and can contain recognition mistakes.",
            "Complex columns, tables and decorative layouts may need manual cleanup.",
          ]}
          faqs={[
            { question: "Can this read scanned PDFs?", answer: "Yes, when OCR is enabled. Tesseract runs locally on pages with little or no selectable text." },
            { question: "Is the DOCX genuine?", answer: "Yes. It is an Office Open XML document built with the docx library." },
            { question: "Are files uploaded?", answer: "No. Text extraction, OCR and document creation happen in your browser." },
            { question: "Will the DOCX match the original page layout?", answer: "It preserves extracted text and useful paragraph breaks, but columns, tables and decorative layouts may need editing." },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />
            {loadError && <Alert variant="warning" title="Could not read this PDF">{loadError}</Alert>}
            {file && !loadError && (
              <>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface/60 p-4 text-sm text-navy-soft">
                  <input type="checkbox" checked={ocr} onChange={(event) => setOcr(event.target.checked)} disabled={busy} className="mt-0.5 size-4 accent-blue" />
                  <span>
                    <span className="font-semibold text-navy">OCR pages with little or no text</span>
                    <span className="mt-0.5 block text-xs text-muted">Uses Tesseract.js locally. It is slower and results should be proofread.</span>
                  </span>
                </label>
                {needsPassword ? (
                  <Input
                    type="password"
                    label="PDF password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={busy}
                    autoComplete="off"
                    hint="This PDF is protected. Enter its password to extract text."
                    wrapperClassName="max-w-sm"
                  />
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted" aria-live="polite">
                      {selectionSummary ? `${selectionSummary} will be read.` : "Loading page previews…"}
                    </p>
                    <PageSelectionPanel
                      file={file}
                      selection={selection}
                      label="Pages to extract"
                      hint="Leave empty for every page, or select pages / enter e.g. 1-3, 5."
                      disabled={busy}
                      onPreviewError={handlePreviewError}
                    />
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
          successTitle="Text extraction complete"
          successMessage={result && `${result.pages.length} ${result.pages.length === 1 ? "page" : "pages"} · ${result.text.length.toLocaleString()} characters · ${formatBytes(result.txtBlob.size)} TXT`}
          actions={result && (
            <ResultButtons
              onDownload={() => downloadBlob(result.txtBlob, `${baseName}.txt`)}
              downloadLabel="Download TXT"
              onReset={reset}
              resetLabel="Extract another PDF"
            >
              <Button variant="outline" size="lg" onClick={() => downloadBlob(result.docxBlob, `${baseName}.docx`)} leftIcon={<Download className="size-5" aria-hidden="true" />}>
                Download DOCX
              </Button>
            </ResultButtons>
          )}
        />

        {done && result && (
          <div className="space-y-4">
            {!result.text.trim() && (
              <Alert variant="warning" title="No text found">
                No usable text was found on the selected pages. If they are scans, try again with OCR enabled.
              </Alert>
            )}
            {result.ocrPages.length > 0 && (
              <Alert variant="info" title="OCR was used">OCR processed page {result.ocrPages.join(", ")}. Proofread spelling and line breaks.</Alert>
            )}
            {result.emptyPages.length > 0 && (
              <Alert variant="warning" title="Some pages had no text">Page {result.emptyPages.join(", ")} produced no usable text.</Alert>
            )}
            <div>
              <h2 className="mb-2 text-base font-semibold text-navy">Extracted text preview</h2>
              <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-white p-4 font-sans text-sm leading-6 text-navy-soft">
                {result.text || "No text extracted."}
              </pre>
            </div>
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={handleExtract} loading={busy} disabled={!canExtract || busy} leftIcon={<FileSearch className="size-5" aria-hidden="true" />}>
              Extract text
            </Button>
            {busy && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

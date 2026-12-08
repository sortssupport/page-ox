"use client";

import { useEffect, useState } from "react";
import { FileText, ShieldCheck, TriangleAlert } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  fetchWordToPdfStatus,
  wordToPdf,
  WORD_TO_PDF_LIMITATIONS,
  WORD_TO_PDF_NOTE,
  type DocxEngineStatus,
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
  const [engine, setEngine] = useState<DocxEngineStatus | null>(null);
  const [engineLoading, setEngineLoading] = useState(true);
  const [result, setResult] = useState<WordToPdfBatchResult | null>(null);
  const proc = useToolProcess();

  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const engineReady = Boolean(engine?.available);
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  const invalid = files.find((f) => getExtension(f.name) !== ".docx");

  useEffect(() => {
    let cancelled = false;
    // engineLoading starts as true; this effect runs once on mount.
    fetchWordToPdfStatus()
      .then((status) => {
        if (!cancelled) setEngine(status);
      })
      .catch(() => {
        if (!cancelled) {
          setEngine({
            available: false,
            engine: null,
            detail: "Could not check the conversion engine.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setEngineLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  async function handleConvert() {
    if (files.length === 0 || !engineReady || invalid) return;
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
          intro="Convert .docx files with a real LibreOffice rendering engine — not a text scrape. Headings, tables, images and page breaks stay far closer to Word than browser-only HTML export."
          steps={[
            "Upload one or more .docx files. Filenames and sizes appear so you can confirm the right documents.",
            "Wait for the engine status to show LibreOffice or Gotenberg is online.",
            "Press Convert. Progress covers upload, LibreOffice rendering, and download.",
            "Preview the PDF (single file) and download. Multiple files arrive as a ZIP of PDFs.",
          ]}
          tips={[
            "This tool never pretends mammoth/jsPDF text extraction is a complete Word conversion.",
            "For best font fidelity, install common Office fonts on the conversion host (or use a Gotenberg image that includes them).",
            "Password-protected and legacy .doc files are rejected with a clear error — re-save as .docx first.",
            "Corrupted packages (invalid OOXML/ZIP) are blocked before LibreOffice runs.",
          ]}
          faqs={[
            {
              question: "How is this different from “HTML to PDF” converters?",
              answer:
                "We send your DOCX through LibreOffice Writer’s PDF export (locally or via Gotenberg). That preserves layout far better than extracting text to HTML and redrawing it.",
            },
            {
              question: "Will the PDF match Word exactly?",
              answer:
                "Usually very closely for text, headings, tables, images and page breaks. Macros, some OLE objects, and rare desktop-publishing tricks may differ. Missing fonts on the server can substitute typefaces.",
            },
            {
              question: "Why is the engine offline?",
              answer:
                "Install LibreOffice and set LIBREOFFICE_PATH, or run `docker compose up gotenberg` and set GOTENBERG_URL. The status banner explains what is missing.",
            },
            {
              question: "Are my documents stored?",
              answer:
                "Uploads are written to a temporary directory for conversion and deleted afterward. Nothing is kept as a permanent document archive.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            {engineLoading ? (
              <Alert variant="info" title="Checking conversion engine">
                Looking for LibreOffice or Gotenberg…
              </Alert>
            ) : engineReady ? (
              <Alert variant="success" title="LibreOffice engine ready">
                <span className="inline-flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {engine?.detail} Documents are rendered with a genuine Writer → PDF export, not browser text
                    extraction.
                  </span>
                </span>
              </Alert>
            ) : (
              <Alert variant="warning" title="Conversion engine unavailable">
                <span className="inline-flex items-start gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {engine?.detail}
                    <span className="mt-2 block text-sm">
                      Start Gotenberg with <code className="rounded bg-white/70 px-1">docker compose up gotenberg</code>{" "}
                      and set <code className="rounded bg-white/70 px-1">GOTENBERG_URL</code>, or install LibreOffice and
                      set <code className="rounded bg-white/70 px-1">LIBREOFFICE_PATH</code>.
                    </span>
                  </span>
                </span>
              </Alert>
            )}

            <FileUploader
              tool={tool}
              value={files}
              onChange={updateFiles}
              disabled={busy || !engineReady}
              title="Drop Word documents here"
              description="DOCX only — up to 10 files. Legacy .doc must be re-saved as .docx."
            />

            <Alert variant="info" title="About this conversion">
              {WORD_TO_PDF_NOTE}
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                {WORD_TO_PDF_LIMITATIONS.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Alert>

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
              <p className="mt-1 text-sm">Engine: {result.engine}</p>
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
              disabled={!engineReady || files.length === 0 || Boolean(invalid) || busy}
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

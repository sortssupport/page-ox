"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Minimize2 } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  type CompressionLevel,
  type CompressionMethod,
  type CompressResult,
} from "@/lib/pdf/compress";
import { compressPdfResponsive } from "@/lib/pdf/compressRunner";
import { getPdfPageCount, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ChoiceGroup } from "@/components/tools/ChoiceGroup";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("compress-pdf")!;

const METHOD_LABELS: Record<CompressionMethod, string> = {
  original: "Original kept",
  optimized: "Structure optimized",
  images: "Images recompressed",
  rasterized: "Pages converted to images",
};

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [level, setLevel] = useState<CompressionLevel>("recommended");
  const [allowRasterize, setAllowRasterize] = useState(true);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [result, setResult] = useState<CompressResult | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const reduced = !!result && result.percentReduced > 0 && result.compressedSize < result.originalSize;

  useEffect(() => {
    if (!file) {
      setPageCount(null);
      return;
    }
    let cancelled = false;
    void getPdfPageCount(file, { password: password || undefined })
      .then((count) => {
        if (!cancelled) setPageCount(count);
      })
      .catch((error) => {
        if (cancelled) return;
        if (isPdfLoadError(error) && (error.code === "password-required" || error.code === "incorrect-password")) {
          setNeedsPassword(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [file, password]);

  function updateFiles(next: File[]) {
    setFiles(next);
    setNeedsPassword(false);
    setPassword("");
    setPageCount(null);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  async function handleCompress() {
    if (!file) return;
    const output = await proc.run(async (signal) => {
      try {
        return await compressPdfResponsive(file, {
          level,
          allowRasterize,
          password: password || undefined,
          signal,
          onProgress: (p, m) => proc.setProgress(p, m),
        });
      } catch (error) {
        if (isPdfLoadError(error) && (error.code === "password-required" || error.code === "incorrect-password")) {
          setNeedsPassword(true);
        }
        // Worker may reject with a plain Error that carries `code`.
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          (error.code === "password-required" || error.code === "incorrect-password")
        ) {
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
    setPageCount(null);
  }

  const outputName = file ? `${getBaseName(file.name)}-compressed.pdf` : "compressed.pdf";
  const barWidth = reduced && result ? Math.min(100, Math.max(4, 100 - result.percentReduced)) : 100;

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Compress PDF"
          intro="Shrink PDF files in your browser with honest results. We optimize structure, recompress embedded images, and only convert pages to images when that clearly helps — never claiming a smaller file unless the bytes actually drop."
          steps={[
            "Upload a PDF (up to 50 MB). You will see its size and page count.",
            "Choose High, Recommended or Low compression. Recommended balances size and clarity.",
            "Press Compress PDF. Heavy work runs in a Web Worker when available so the tab stays responsive.",
            "Compare original vs compressed sizes and the real percentage reduction, then download.",
          ]}
          tips={[
            "Photo-heavy and scanned PDFs shrink the most. Text-only files are often already small.",
            "If reduction is 0%, the file could not be made smaller without hurting quality — we return your original.",
            "Turn off page-to-image conversion to keep text selectable; savings may be smaller.",
            "Very large page counts skip full-page rasterization to protect browser memory.",
          ]}
          faqs={[
            {
              question: "How does compression work?",
              answer:
                "First we rewrite the PDF structure losslessly, then downscale and recompress embedded images while keeping text live. Only if that is not enough (and you allow it) do we render pages to JPEG.",
            },
            {
              question: "Why did my file not get smaller?",
              answer:
                "Some PDFs are already optimized. When no smaller valid output exists, we show 0% reduction and keep your original — we never fake compression.",
            },
            {
              question: "Will text stay selectable?",
              answer:
                "Yes for structural and image recompression. If pages are converted to images, text becomes non-selectable and we tell you clearly.",
            },
            {
              question: "Are files uploaded?",
              answer: "No. Compression runs locally in your browser (and a Web Worker when supported).",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />

            {file && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">Original size</p>
                    <p className="mt-1 text-2xl font-bold text-navy">{formatBytes(file.size)}</p>
                  </div>
                  <div className="rounded-2xl border border-border bg-surface p-4">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">Pages</p>
                    <p className="mt-1 text-2xl font-bold text-navy">
                      {pageCount != null ? pageCount : needsPassword ? "—" : "…"}
                    </p>
                  </div>
                </div>

                <ChoiceGroup
                  legend="Compression level"
                  value={level}
                  onChange={setLevel}
                  disabled={busy}
                  options={[
                    { value: "low", label: "Low", description: "Best quality, modest savings." },
                    { value: "recommended", label: "Recommended", description: "Balanced size and clarity." },
                    { value: "high", label: "High", description: "Smallest file, lower image quality." },
                  ]}
                />

                <label className="flex cursor-pointer items-start gap-3 text-sm text-navy-soft">
                  <input
                    type="checkbox"
                    checked={allowRasterize}
                    onChange={(e) => setAllowRasterize(e.target.checked)}
                    disabled={busy}
                    className="mt-0.5 size-4 accent-blue"
                  />
                  <span>
                    Allow converting pages to images if that is the only way to shrink the file. Text will no longer be
                    selectable in that case.
                  </span>
                </label>

                {needsPassword && (
                  <Input
                    type="password"
                    label="PDF password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    autoComplete="off"
                    hint="This PDF is protected. Enter its password (pages will be converted to images)."
                    wrapperClassName="max-w-sm"
                  />
                )}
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
          successTitle={reduced ? "Your PDF is smaller!" : "This PDF could not be made smaller"}
          successMessage={
            result &&
            (reduced
              ? `Reduced by ${result.percentReduced}% — from ${formatBytes(result.originalSize)} to ${formatBytes(result.compressedSize)}.`
              : "No smaller valid file could be produced, so your original is returned unchanged.")
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() => downloadBlob(result.blob, reduced ? outputName : file ? file.name : outputName)}
                downloadLabel={reduced ? "Download compressed PDF" : "Download original PDF"}
                onReset={reset}
                resetLabel="Compress another PDF"
              />
            )
          }
        />

        {done && result && (
          <div className="space-y-5">
            {!reduced && (
              <Alert variant="warning" title="No size reduction">
                {result.note ??
                  "Compression could not shrink this file without hurting quality. Your original PDF is unchanged."}
              </Alert>
            )}

            <div className="rounded-2xl border border-border bg-white p-5 shadow-soft">
              <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Before and after</h2>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-navy">Original</span>
                    <span className="text-muted">{formatBytes(result.originalSize)}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-surface-strong">
                    <div className="h-full w-full rounded-full bg-navy/35" />
                  </div>
                </div>
                <ArrowRight className="mx-auto hidden size-5 shrink-0 text-blue sm:block" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-navy">{reduced ? "Compressed" : "Result"}</span>
                    <span className={reduced ? "font-semibold text-success" : "text-muted"}>
                      {formatBytes(result.compressedSize)}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-surface-strong">
                    <div
                      className={reduced ? "h-full rounded-full bg-success transition-all" : "h-full w-full rounded-full bg-navy/35"}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              </div>

              <dl className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-surface p-4">
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Original</dt>
                  <dd className="mt-1 text-xl font-bold text-navy">{formatBytes(result.originalSize)}</dd>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                    {reduced ? "Compressed" : "Final"}
                  </dt>
                  <dd className="mt-1 text-xl font-bold text-navy">{formatBytes(result.compressedSize)}</dd>
                </div>
                <div className="rounded-xl border border-border bg-surface p-4">
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Reduction</dt>
                  <dd className={reduced ? "mt-1 text-xl font-bold text-success" : "mt-1 text-xl font-bold text-navy"}>
                    {reduced ? `${result.percentReduced}%` : "0%"}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
                <Badge variant={reduced ? "success" : "neutral"}>{METHOD_LABELS[result.method]}</Badge>
                <span>
                  {result.pageCount} {result.pageCount === 1 ? "page" : "pages"}
                </span>
              </div>

              {reduced && result.note && (
                <Alert variant="info" title="How it was compressed" className="mt-4">
                  {result.note}
                </Alert>
              )}
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Preview</h2>
              <PdfPreview file={result.blob} maxPages={12} thumbnailWidth={140} />
            </div>
          </div>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button
              size="lg"
              onClick={handleCompress}
              loading={busy}
              disabled={!file || (needsPassword && !password)}
              leftIcon={<Minimize2 className="size-5" aria-hidden="true" />}
              className="bg-blue hover:bg-blue-dark"
            >
              Compress PDF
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

        {!done && file && !needsPassword && (
          <PdfPreview
            file={file}
            maxPages={8}
            thumbnailWidth={110}
            onPageCount={setPageCount}
            onError={(error) => {
              if (isPdfLoadError(error) && error.code === "password-required") setNeedsPassword(true);
            }}
          />
        )}
      </div>
    </ToolShell>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Images } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { pdfToPng, PNG_DPI_OPTIONS, zipPngPages, type PngPage } from "@/lib/pdf/pdfToPng";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName, revokeObjectUrls } from "@/lib/utils";
import { usePageSelection } from "@/hooks/usePageSelection";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageSelectionPanel } from "@/components/tools/PageSelectionPanel";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("pdf-to-png")!;

interface ConvertedImage {
  page: PngPage;
  url: string;
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [dpi, setDpi] = useState("150");
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [images, setImages] = useState<ConvertedImage[]>([]);
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const selection = usePageSelection();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && images.length > 0;
  const convertAll = selection.selected.length === 0 && !selection.error;
  const canConvert = Boolean(file) && !loadError && !selection.error && (!needsPassword || Boolean(password));
  const selectionSummary = useMemo(() => {
    if (!selection.pageCount) return "";
    return convertAll ? `All ${selection.pageCount} pages` : `${selection.selected.length} of ${selection.pageCount} pages`;
  }, [convertAll, selection.pageCount, selection.selected.length]);

  useEffect(() => () => revokeObjectUrls(images.map((image) => image.url)), [images]);

  function updateFiles(next: File[]) {
    setFiles(next);
    selection.clear();
    setNeedsPassword(false);
    setPassword("");
    setLoadError(null);
    setZipError(null);
    setImages([]);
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
    if (!file || !canConvert) return;
    const output = await proc.run(async (signal) => {
      try {
        return await pdfToPng(file, {
          dpi: Number(dpi),
          pages: convertAll ? undefined : selection.selected,
          password: password || undefined,
          baseName: getBaseName(file.name),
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
    if (output) setImages(output.map((page) => ({ page, url: URL.createObjectURL(page.blob) })));
  }

  async function downloadZip() {
    setZipping(true);
    setZipError(null);
    try {
      const blob = await zipPngPages(images.map((image) => image.page));
      downloadBlob(blob, `${file ? getBaseName(file.name) : "pages"}_png.zip`);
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
    setImages([]);
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
    setZipError(null);
  }

  const totalSize = images.reduce((sum, image) => sum + image.page.blob.size, 0);

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="PDF to PNG"
          intro="Render PDF pages as crisp, lossless PNG images. Pick pages and resolution, preview every result, then download one image or a ZIP."
          steps={[
            "Upload a PDF and choose specific pages, or leave the selection empty for every page.",
            "Choose a resolution from 72 to 300 DPI.",
            "Convert to real lossless PNG files in your browser.",
            "Preview and download images individually or together as a ZIP.",
          ]}
          tips={[
            "150 DPI works well for screens; use 300 DPI for print or detailed diagrams.",
            "PNG is lossless and often larger than JPG, especially for photo-heavy pages.",
            "Very large pages are scaled to the browser's safe canvas limit.",
          ]}
          faqs={[
            { question: "Are these real PNG files?", answer: "Yes. Each page is rendered and encoded as image/png." },
            { question: "Can I choose pages?", answer: "Yes. Click thumbnails or enter ranges such as 1-3, 5." },
            { question: "Are files uploaded?", answer: "No. Rendering and ZIP creation happen on your device." },
            { question: "Why might a high-resolution export take longer?", answer: "Higher DPI creates larger page images and uses more device memory. Try a lower resolution for long PDFs or older devices." },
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
                <Select
                  label="Resolution"
                  value={dpi}
                  onChange={(event) => setDpi(event.target.value)}
                  disabled={busy}
                  hint="Higher DPI creates sharper, larger PNG files."
                  wrapperClassName="max-w-sm"
                >
                  {PNG_DPI_OPTIONS.map((option) => (
                    <option key={option.value} value={String(option.value)}>{option.label}</option>
                  ))}
                </Select>
                {needsPassword ? (
                  <Input
                    type="password"
                    label="PDF password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={busy}
                    autoComplete="off"
                    hint="This PDF is protected. Enter its password to convert it."
                    wrapperClassName="max-w-sm"
                  />
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted" aria-live="polite">
                      {selectionSummary ? `${selectionSummary} will be converted.` : "Loading page previews…"}
                    </p>
                    <PageSelectionPanel
                      file={file}
                      selection={selection}
                      label="Pages to convert"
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
          successTitle={`Converted ${images.length} ${images.length === 1 ? "page" : "pages"} to PNG`}
          successMessage={`${formatBytes(totalSize)} total · ${dpi} DPI · lossless PNG`}
          actions={
            <ResultButtons
              onReset={reset}
              resetLabel="Convert another PDF"
              onDownload={
                images.length > 1
                  ? downloadZip
                  : images[0]
                    ? () => downloadBlob(images[0].page.blob, images[0].page.filename)
                    : undefined
              }
              downloadLabel={images.length > 1 ? "Download all as ZIP" : "Download PNG"}
            />
          }
        />

        {zipError && <Alert variant="error" title="ZIP failed" onDismiss={() => setZipError(null)}>{zipError}</Alert>}
        {zipping && <p className="text-sm text-muted">Building ZIP archive…</p>}

        {done && (
          <ul aria-label="Converted PNG images" className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {images.map(({ page, url }) => (
              <li key={page.filename} className="overflow-hidden rounded-xl border border-border bg-white shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob URL preview */}
                <img src={url} alt={`Page ${page.pageNumber} as PNG`} className="block h-auto w-full bg-surface" />
                <div className="space-y-2 p-2.5">
                  <p className="text-xs font-medium text-navy">Page {page.pageNumber}</p>
                  <p className="text-xs text-muted">{page.width}×{page.height}px · {formatBytes(page.blob.size)}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => downloadBlob(page.blob, page.filename)}
                    leftIcon={<Download className="size-4" aria-hidden="true" />}
                  >
                    Download PNG
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={handleConvert}
              loading={busy}
              disabled={!canConvert || busy}
              leftIcon={<Images className="size-5" aria-hidden="true" />}
            >
              Convert to PNG
            </Button>
            {busy && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

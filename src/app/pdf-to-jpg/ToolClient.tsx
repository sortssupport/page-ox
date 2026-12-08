"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, ImageDown } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { JPG_DPI_OPTIONS, zipJpgPages, type JpgPage } from "@/lib/pdf/pdfToJpg";
import { pdfToJpgResponsive } from "@/lib/pdf/pdfToJpgRunner";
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

const tool = getToolBySlug("pdf-to-jpg")!;

interface ConvertedImage {
  page: JpgPage;
  url: string;
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [quality, setQuality] = useState(85);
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
    if (convertAll) return `All ${selection.pageCount} pages`;
    return `${selection.selected.length} of ${selection.pageCount} pages`;
  }, [convertAll, selection.pageCount, selection.selected.length]);

  useEffect(() => {
    return () => revokeObjectUrls(images.map((image) => image.url));
  }, [images]);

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
      if (error.code === "too-large") {
        setLoadError(error.message);
        return;
      }
    }
    setLoadError(getErrorMessage(error, "Could not open this PDF."));
  }

  async function handleConvert() {
    if (!file || !canConvert) return;
    const output = await proc.run(async (signal) => {
      try {
        return await pdfToJpgResponsive(file, {
          quality: quality / 100,
          dpi: Number(dpi),
          pages: convertAll ? undefined : selection.selected,
          password: password || undefined,
          baseName: getBaseName(file.name),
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
    if (output) {
      setImages(output.map((page) => ({ page, url: URL.createObjectURL(page.blob) })));
    }
  }

  async function downloadZip() {
    setZipping(true);
    setZipError(null);
    try {
      const blob = await zipJpgPages(images.map((i) => i.page));
      downloadBlob(blob, `${file ? getBaseName(file.name) : "pages"}_jpg.zip`);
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

  const totalSize = images.reduce((sum, i) => sum + i.page.blob.size, 0);

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="PDF to JPG"
          intro="Turn every PDF page into a clear JPG image. Choose quality and resolution, preview the results, then download pages individually or all together as a ZIP — entirely in your browser."
          steps={[
            "Upload a PDF. Thumbnails appear so you can pick specific pages, or leave the selection empty to convert every page.",
            "Set JPG quality (10%–100%) and resolution (72–300 DPI). Higher values look sharper and create larger files.",
            "Press Convert to JPG. Each page is rendered with PDF.js onto a canvas and encoded as a real JPEG.",
            "Preview the images with their pixel size and file size, download one page, or grab everything in a ZIP.",
          ]}
          tips={[
            "150 DPI at 85% quality is a strong default for screens. Use 300 DPI when you plan to print.",
            "JPG has no transparency — empty page areas become white.",
            "Large PDFs run in a Web Worker when the browser allows it, so the page stays responsive.",
            "If a page is enormous, rendering is automatically scaled down to fit the browser’s canvas limit.",
          ]}
          faqs={[
            {
              question: "Are the downloads real JPG files?",
              answer:
                "Yes. Each page is drawn to a canvas and encoded as image/jpeg. Files start with a standard JPEG header and open in any image viewer.",
            },
            {
              question: "Can I convert only some pages?",
              answer:
                "Yes. Click thumbnails or type ranges such as 1-3, 5. Leave the selection empty to convert the whole document.",
            },
            {
              question: "What quality should I pick?",
              answer:
                "85% balances clarity and size. Drop toward 50–60% for smaller files, or raise to 95–100% for photos and print.",
            },
            {
              question: "Are my files uploaded?",
              answer: "No. Rendering and compression happen on your device. Nothing is sent to a server.",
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
              <Alert variant="warning" title="Could not read this PDF">
                {loadError}
              </Alert>
            )}

            {file && !loadError && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="jpg-quality" className="mb-1.5 flex justify-between text-sm font-semibold text-navy">
                      <span>JPG quality</span>
                      <span className="tabular-nums text-blue">{quality}%</span>
                    </label>
                    <input
                      id="jpg-quality"
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      disabled={busy}
                      className="h-11 w-full accent-blue"
                    />
                    <p className="text-xs text-muted">10% is smallest; 100% is sharpest. Default 85%.</p>
                  </div>
                  <Select
                    label="Resolution"
                    value={dpi}
                    onChange={(e) => setDpi(e.target.value)}
                    disabled={busy}
                    hint="Dots per inch used when drawing each page."
                  >
                    {JPG_DPI_OPTIONS.map((option) => (
                      <option key={option.value} value={String(option.value)}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>

                {needsPassword && (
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
                )}

                {!needsPassword && (
                  <div className="space-y-2">
                    <p className="text-sm text-muted" aria-live="polite">
                      {selectionSummary
                        ? `${selectionSummary} will be converted. Click thumbnails or type a range to limit pages.`
                        : "Loading page previews…"}
                    </p>
                    <PageSelectionPanel
                      file={file}
                      selection={selection}
                      label="Pages to convert"
                      hint="Leave empty to convert every page, or select pages / type e.g. 1-3, 5."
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
          successTitle={`Converted ${images.length} ${images.length === 1 ? "page" : "pages"} to JPG`}
          successMessage={`${formatBytes(totalSize)} total · ${dpi} DPI · ${Math.round((images[0]?.page.quality ?? quality / 100) * 100)}% quality`}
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
              downloadLabel={images.length > 1 ? "Download all as ZIP" : "Download JPG"}
            />
          }
        />

        {zipError && (
          <Alert variant="error" title="ZIP failed" onDismiss={() => setZipError(null)}>
            {zipError}
          </Alert>
        )}
        {zipping && <p className="text-sm text-muted">Building ZIP archive…</p>}

        {done && (
          <ul aria-label="Converted images" className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {images.map(({ page, url }) => (
              <li key={page.filename} className="overflow-hidden rounded-xl border border-border bg-white shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element -- blob: URL previews */}
                <img
                  src={url}
                  alt={`Page ${page.pageNumber} as JPG`}
                  width={page.width}
                  height={page.height}
                  className="block h-auto w-full bg-surface"
                />
                <div className="space-y-2 p-2.5">
                  <p className="text-xs font-medium text-navy">Page {page.pageNumber}</p>
                  <p className="text-xs text-muted">
                    {page.width}×{page.height}px · {formatBytes(page.blob.size)}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => downloadBlob(page.blob, page.filename)}
                    leftIcon={<Download className="size-4" aria-hidden="true" />}
                  >
                    Download JPG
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
              leftIcon={<ImageDown className="size-5" aria-hidden="true" />}
            >
              Convert to JPG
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

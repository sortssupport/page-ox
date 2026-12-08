"use client";

import { useEffect, useState } from "react";
import { Download, ImageDown } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { extractImagesFromPdf, type ExtractedPdfImage } from "@/lib/pdf/extractImages";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { zipFiles } from "@/lib/pdf/split";
import { downloadBlob, formatBytes, getBaseName, revokeObjectUrls } from "@/lib/utils";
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

const tool = getToolBySlug("extract-images-from-pdf")!;

interface PreviewImage {
  image: ExtractedPdfImage;
  url: string;
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [images, setImages] = useState<PreviewImage[] | null>(null);
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && images !== null;
  const totalSize = images?.reduce((sum, item) => sum + item.image.blob.size, 0) ?? 0;

  useEffect(() => () => revokeObjectUrls(images?.map((item) => item.url) ?? []), [images]);

  function updateFiles(next: File[]) {
    setFiles(next);
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
    setImages(null);
    setZipError(null);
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
    if (!file || loadError) return;
    const output = await proc.run(async (signal) => {
      try {
        return await extractImagesFromPdf(file, {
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
    if (output) setImages(output.map((image) => ({ image, url: URL.createObjectURL(image.blob) })));
  }

  async function downloadZip() {
    if (!images?.length) return;
    setZipping(true);
    setZipError(null);
    try {
      const blob = await zipFiles(images.map(({ image }) => ({ filename: image.filename, blob: image.blob })));
      downloadBlob(blob, `${file ? getBaseName(file.name) : "pdf"}_images.zip`);
    } catch (error) {
      setZipError(getErrorMessage(error, "The ZIP file could not be created."));
    } finally {
      setZipping(false);
    }
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
    setImages(null);
    setZipError(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Extract Images from PDF"
          intro="Find raster images embedded inside a PDF, preview their real dimensions and file sizes, and download them individually or in a ZIP."
          steps={[
            "Upload a PDF and confirm that it opens in the preview.",
            "Start extraction to scan each page's image drawing operations.",
            "Review every decoded image with its page, dimensions, format and size.",
            "Download one image or bundle all results into a ZIP.",
          ]}
          tips={[
            "This extracts embedded raster images, not full-page screenshots.",
            "Original JPEG and PNG bytes are kept when PDF.js exposes them; decoded formats are exported as PNG.",
            "Vector artwork, text, masks and unusual proprietary encodings may not appear as extractable images.",
          ]}
          faqs={[
            { question: "Why are some graphics missing?", answer: "They may be vector paths, text, masks, or an image encoding PDF.js does not expose as pixels." },
            { question: "Does this screenshot each page?", answer: "No. It extracts embedded image objects, so page text and vector graphics are not included." },
            { question: "Are files uploaded?", answer: "No. PDF scanning, image encoding and ZIP creation run locally." },
            { question: "How can I save vector artwork?", answer: "Render the page with PDF to PNG or PDF to JPG instead; those tools export a page image that includes visible vector graphics and text." },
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
              needsPassword ? (
                <Input
                  type="password"
                  label="PDF password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={busy}
                  autoComplete="off"
                  hint="This PDF is protected. Enter its password to extract images."
                  wrapperClassName="max-w-sm"
                />
              ) : (
                <PdfPreview file={file} maxPages={12} thumbnailWidth={120} onError={handlePreviewError} />
              )
            )}
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle={images?.length ? `Extracted ${images.length} ${images.length === 1 ? "image" : "images"}` : "Extraction finished"}
          successMessage={images?.length ? `${formatBytes(totalSize)} total · JPG and PNG output` : "No extractable raster images were found."}
          actions={done && (
            <ResultButtons
              onDownload={images?.length ? downloadZip : undefined}
              downloadLabel="Download all as ZIP"
              onReset={reset}
              resetLabel="Extract from another PDF"
            />
          )}
        />

        {done && images?.length === 0 && (
          <Alert variant="info" title="No embedded images found">
            This PDF may contain only text, vector artwork, full-page masks, or image encodings that PDF.js cannot expose.
          </Alert>
        )}
        {zipError && <Alert variant="error" title="ZIP failed" onDismiss={() => setZipError(null)}>{zipError}</Alert>}
        {zipping && <p className="text-sm text-muted">Building ZIP archive…</p>}

        {done && images && images.length > 0 && (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4" aria-label="Extracted images">
            {images.map(({ image, url }) => (
              <li key={image.filename} className="overflow-hidden rounded-xl border border-border bg-white shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL */}
                <img src={url} alt={`Extracted image ${image.imageNumber} from page ${image.pageNumber}`} className="aspect-square size-full object-contain bg-surface p-2" />
                <div className="space-y-2 p-2.5">
                  <p className="truncate text-xs font-medium text-navy" title={image.filename}>{image.filename}</p>
                  <p className="text-xs text-muted">Page {image.pageNumber} · {image.width}×{image.height}px</p>
                  <p className="text-xs text-muted">{image.format.toUpperCase()} · {formatBytes(image.blob.size)}</p>
                  <Button size="sm" variant="outline" className="w-full" onClick={() => downloadBlob(image.blob, image.filename)} leftIcon={<Download className="size-4" aria-hidden="true" />}>
                    Download
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={handleExtract} loading={busy} disabled={!file || Boolean(loadError) || (needsPassword && !password) || busy} leftIcon={<ImageDown className="size-5" aria-hidden="true" />}>
              Extract images
            </Button>
            {busy && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

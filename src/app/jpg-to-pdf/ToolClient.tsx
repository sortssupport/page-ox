"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, FileImage, RefreshCw, X } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  jpgToPdf,
  MARGIN_PRESETS_MM,
  type ImageFitMode,
  type ImageOrientation,
  type ImagePageSize,
} from "@/lib/pdf/jpgToPdf";
import type { PdfResult } from "@/lib/pdf/types";
import { downloadBlob, formatBytes, getBaseName, validateFile } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ChoiceGroup } from "@/components/tools/ChoiceGroup";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { SortableGrid } from "@/components/tools/SortableGrid";
import { TileButton } from "@/components/tools/PageTile";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("jpg-to-pdf")!;

type MarginKey = keyof typeof MARGIN_PRESETS_MM;

interface ImageItem {
  id: string;
  file: File;
}

let imageSeq = 0;
function makeItem(file: File): ImageItem {
  imageSeq += 1;
  return { id: `img-${imageSeq}-${file.name}-${file.size}`, file };
}

/** Image thumbnail that owns (and revokes) its own object URL. */
function ImageThumb({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      objectUrl = URL.createObjectURL(file);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  return (
    <div className="flex aspect-[4/3] items-center justify-center bg-surface p-2 sm:aspect-square">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- blob: URL previews
        <img src={url} alt={file.name} draggable={false} className="h-full w-full object-contain" />
      ) : (
        <div className="size-full animate-pulse rounded-md bg-surface-strong" />
      )}
    </div>
  );
}

export default function ToolClient() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<ImagePageSize>("a4");
  const [orientation, setOrientation] = useState<ImageOrientation>("auto");
  const [margin, setMargin] = useState<MarginKey>("small");
  const [fit, setFit] = useState<"fit" | "fill">("fit");
  const [customWidth, setCustomWidth] = useState("210");
  const [customHeight, setCustomHeight] = useState("297");
  const [customUnit, setCustomUnit] = useState<"mm" | "in">("mm");
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [rejectMessages, setRejectMessages] = useState<string[]>([]);
  const [result, setResult] = useState<PdfResult | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceInputId = useId();
  const proc = useToolProcess();

  const files = useMemo(() => items.map((item) => item.file), [items]);
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  const customValid =
    pageSize !== "custom" ||
    (Number(customWidth) > 0 && Number(customHeight) > 0 && Number.isFinite(Number(customWidth)) && Number.isFinite(Number(customHeight)));

  function syncFiles(nextFiles: File[]) {
    setItems((current) => {
      // Preserve ids for files that still exist (same object or same fingerprint).
      const unused = new Map(current.map((item) => [`${item.file.name}:${item.file.size}:${item.file.lastModified}`, item]));
      return nextFiles.map((file) => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        const existing = unused.get(key);
        if (existing) {
          unused.delete(key);
          return { ...existing, file };
        }
        return makeItem(file);
      });
    });
    setRejectMessages([]);
    if (proc.status === "error") proc.reset();
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((current) => {
      const next = current.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function removeAt(index: number) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  function startReplace(index: number) {
    setReplaceIndex(index);
    // Defer so replaceIndex is set before the click opens the picker.
    requestAnimationFrame(() => replaceInputRef.current?.click());
  }

  function onReplaceSelected(list: FileList | null) {
    const index = replaceIndex;
    setReplaceIndex(null);
    if (index === null || !list?.[0]) return;
    const file = list[0];
    const check = validateFile(file, {
      accept: [...tool.accepts.mimeTypes, ...tool.accepts.extensions],
      maxSizeMB: tool.maxFileSizeMB,
    });
    if (!check.valid) {
      setRejectMessages([check.error ?? `"${file.name}" was rejected.`]);
      return;
    }
    setItems((current) => current.map((item, i) => (i === index ? makeItem(file) : item)));
    setRejectMessages([]);
    if (replaceInputRef.current) replaceInputRef.current.value = "";
  }

  async function handleConvert() {
    if (files.length === 0 || !customValid) return;
    const output = await proc.run(async (signal) =>
      jpgToPdf(files, {
        pageSize,
        orientation: pageSize === "fit" ? "auto" : orientation,
        margin: MARGIN_PRESETS_MM[margin],
        marginUnit: "mm",
        fit: fit as ImageFitMode,
        customSize:
          pageSize === "custom"
            ? { width: Number(customWidth), height: Number(customHeight), unit: customUnit }
            : undefined,
        signal,
        onProgress: (p, m) => proc.setProgress(p, m),
      }),
    );
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setItems([]);
    setResult(null);
    setRejectMessages([]);
  }

  const outputName =
    files.length === 1 ? `${getBaseName(files[0].name)}.pdf` : `images-${files.length}p.pdf`;

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="JPG to PDF"
          intro="Turn photos, scans and screenshots into a clean, shareable PDF. Arrange images, choose page size and margins, and keep every picture sharp — no stretching."
          steps={[
            "Drop one or many images (JPG, PNG, WebP, GIF, BMP) into the uploader, or browse your device.",
            "Reorder with drag-and-drop or the arrows. Remove or replace any image before converting.",
            "Pick A4, A3, Letter or a custom size, set portrait/landscape, margins, and Fit or Fill.",
            "Convert, preview the PDF pages, then download. One image becomes one page, in your order.",
          ]}
          tips={[
            "Fit shows the whole image (may leave margins). Fill covers the page (may crop edges). Neither stretches the picture.",
            "Use Fit to image when each page should match its photo exactly.",
            "Phone photos keep EXIF orientation, so they land upright in the PDF.",
            "JPG and PNG files are embedded as-is for maximum quality; other formats are re-encoded at high quality only when needed.",
          ]}
          faqs={[
            {
              question: "Which formats can I convert?",
              answer:
                "JPG, JPEG, PNG, WebP, GIF and BMP. JPEG and PNG embed directly; other formats are converted in your browser first.",
            },
            {
              question: "Will images look stretched?",
              answer:
                "No. Scaling is always uniform. Fit keeps the full image; Fill covers the page and may crop the edges.",
            },
            {
              question: "Can I mix portrait and landscape photos?",
              answer:
                "Yes. With Automatic orientation, each page follows its image. Or lock every page to portrait or landscape.",
            },
            {
              question: "Do my pictures leave my device?",
              answer: "No. The PDF is built with pdf-lib entirely in your browser.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        <input
          id={replaceInputId}
          ref={replaceInputRef}
          type="file"
          accept={tool.accepts.mimeTypes.join(",")}
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => onReplaceSelected(event.target.files)}
        />

        {!done && (
          <>
            <FileUploader
              tool={tool}
              value={files}
              onChange={syncFiles}
              hideFileList
              disabled={busy}
              onReject={setRejectMessages}
              title="Drop images here"
              description="JPG, PNG, WebP, GIF or BMP — add many at once, then drag to reorder."
            />

            {rejectMessages.length > 0 && (
              <Alert variant="warning" title="Some files were skipped" onDismiss={() => setRejectMessages([])}>
                <ul className="list-disc pl-4">
                  {rejectMessages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </Alert>
            )}

            {items.length > 0 && (
              <div className="space-y-5">
                <p className="text-sm text-muted" aria-live="polite">
                  {items.length} {items.length === 1 ? "image" : "images"} · {formatBytes(totalSize)} · drag to reorder,
                  replace, or remove
                </p>

                <SortableGrid
                  label="Images in page order"
                  items={items}
                  disabled={busy}
                  onMove={move}
                  renderItem={({ file }, index) => (
                    <div className="overflow-hidden rounded-xl border border-border bg-white shadow-soft">
                      <div className="relative">
                        <ImageThumb file={file} />
                        <span className="absolute top-1.5 left-1.5 flex size-6 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                          {index + 1}
                        </span>
                      </div>
                      <div className="space-y-1.5 border-t border-border px-2 py-1.5">
                        <p className="truncate text-xs font-medium text-navy" title={file.name}>
                          {file.name}
                        </p>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs text-muted">{formatBytes(file.size)}</span>
                          <div className="flex items-center">
                            <TileButton
                              label={`Move ${file.name} earlier`}
                              disabled={busy || index === 0}
                              onClick={() => move(index, index - 1)}
                            >
                              <ArrowLeft className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Move ${file.name} later`}
                              disabled={busy || index === items.length - 1}
                              onClick={() => move(index, index + 1)}
                            >
                              <ArrowRight className="size-4" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Replace ${file.name}`}
                              disabled={busy}
                              onClick={() => startReplace(index)}
                            >
                              <RefreshCw className="size-3.5" aria-hidden="true" />
                            </TileButton>
                            <TileButton
                              label={`Remove ${file.name}`}
                              tone="danger"
                              disabled={busy}
                              onClick={() => removeAt(index)}
                            >
                              <X className="size-4" aria-hidden="true" />
                            </TileButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                />

                <div className="space-y-5 rounded-2xl border border-border bg-surface/60 p-4 sm:p-5">
                  <ChoiceGroup
                    legend="Page size"
                    value={pageSize}
                    onChange={setPageSize}
                    disabled={busy}
                    columnsClassName="sm:grid-cols-2 lg:grid-cols-3"
                    options={[
                      { value: "a4", label: "A4", description: "210 × 297 mm" },
                      { value: "a3", label: "A3", description: "297 × 420 mm" },
                      { value: "letter", label: "US Letter", description: "8.5 × 11 in" },
                      { value: "custom", label: "Custom", description: "Your width & height" },
                      { value: "fit", label: "Fit to image", description: "Page matches each picture" },
                    ]}
                  />

                  {pageSize === "custom" && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Input
                        label="Width"
                        type="number"
                        min={1}
                        step="any"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        disabled={busy}
                        inputMode="decimal"
                      />
                      <Input
                        label="Height"
                        type="number"
                        min={1}
                        step="any"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        disabled={busy}
                        inputMode="decimal"
                      />
                      <Select
                        label="Unit"
                        value={customUnit}
                        onChange={(e) => setCustomUnit(e.target.value as "mm" | "in")}
                        disabled={busy}
                      >
                        <option value="mm">Millimetres</option>
                        <option value="in">Inches</option>
                      </Select>
                      {!customValid && (
                        <p className="sm:col-span-3 text-sm text-error">Enter positive width and height values.</p>
                      )}
                    </div>
                  )}

                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    <Select
                      label="Orientation"
                      value={orientation}
                      onChange={(e) => setOrientation(e.target.value as ImageOrientation)}
                      disabled={busy || pageSize === "fit"}
                      hint={pageSize === "fit" ? "Not used when pages fit each image." : "Auto follows each photo."}
                    >
                      <option value="auto">Automatic</option>
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </Select>
                    <Select
                      label="Margin"
                      value={margin}
                      onChange={(e) => setMargin(e.target.value as MarginKey)}
                      disabled={busy}
                      hint="White space around each image."
                    >
                      <option value="none">None</option>
                      <option value="small">Small (10 mm)</option>
                      <option value="medium">Medium (20 mm)</option>
                      <option value="large">Large (30 mm)</option>
                    </Select>
                    <Select
                      label="Image placement"
                      value={fit}
                      onChange={(e) => setFit(e.target.value as "fit" | "fill")}
                      disabled={busy || pageSize === "fit"}
                      hint={
                        pageSize === "fit"
                          ? "Pages already match each image."
                          : "Always keeps aspect ratio — never stretches."
                      }
                    >
                      <option value="fit">Fit — show entire image</option>
                      <option value="fill">Fill — cover the page</option>
                    </Select>
                  </div>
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
          successTitle="Your PDF is ready!"
          successMessage={
            result &&
            `${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"} · ${formatBytes(result.blob.size)} · one image per page`
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() => downloadBlob(result.blob, outputName)}
                downloadLabel="Download PDF"
                onReset={reset}
                resetLabel="Convert more images"
              />
            )
          }
        />

        {done && result && <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />}

        {!done && (
          <div className="space-y-3">
            {files.length === 0 && (
              <Alert variant="info" title="No images yet">
                Add at least one image to create a PDF.
              </Alert>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                onClick={handleConvert}
                loading={busy}
                disabled={files.length === 0 || !customValid || busy}
                leftIcon={<FileImage className="size-5" aria-hidden="true" />}
              >
                Convert to PDF
              </Button>
              {busy && (
                <Button variant="outline" size="lg" onClick={proc.abort}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolShell>
  );
}

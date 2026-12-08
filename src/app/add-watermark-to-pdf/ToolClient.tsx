"use client";

import { useMemo, useState } from "react";
import { Droplets, Eye } from "lucide-react";
import { getToolBySlug, type ToolAccept } from "@/lib/tools";
import {
  addWatermark,
  type WatermarkFont,
  type WatermarkPosition,
} from "@/lib/pdf/watermark";
import type { PdfResult } from "@/lib/pdf/types";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { usePageSelection } from "@/hooks/usePageSelection";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { BlobImage } from "@/components/ui/BlobImage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ChoiceGroup } from "@/components/tools/ChoiceGroup";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageSelectionPanel } from "@/components/tools/PageSelectionPanel";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("add-watermark-to-pdf")!;

const IMAGE_ACCEPT: ToolAccept = {
  mimeTypes: ["image/png", "image/jpeg", "image/jpg", "image/webp"],
  extensions: [".png", ".jpg", ".jpeg", ".webp"],
};

const POSITIONS: { value: WatermarkPosition; label: string }[] = [
  { value: "center", label: "Center" },
  { value: "diagonal", label: "Diagonal (center · 45°)" },
  { value: "tile", label: "Repeat across the page" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
  { value: "top-left", label: "Top left" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-right", label: "Bottom right" },
];

type MarkType = "text" | "image";
type PageMode = "all" | "selected";

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [markType, setMarkType] = useState<MarkType>("text");
  const [text, setText] = useState("CONFIDENTIAL");
  const [font, setFont] = useState<WatermarkFont>("helvetica");
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  const [fontSize, setFontSize] = useState(56);
  const [color, setColor] = useState("#888888");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imageScale, setImageScale] = useState(40);
  const [opacity, setOpacity] = useState(30);
  const [position, setPosition] = useState<WatermarkPosition>("diagonal");
  const [rotation, setRotation] = useState(45);
  const [pageMode, setPageMode] = useState<PageMode>("all");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const selection = usePageSelection();
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const imageFile = imageFiles[0] ?? null;
  const busy = proc.status === "processing" || previewBusy;
  const done = proc.status === "success" && result !== null;

  const ready =
    !!file &&
    !loadError &&
    (markType === "text" ? text.trim().length > 0 : !!imageFile) &&
    (pageMode === "all" || (selection.selected.length > 0 && !selection.error));

  const overlayStyle = useMemo(() => {
    const pos = position === "diagonal" ? "center" : position;
    const map: Record<string, string> = {
      center: "50% 50%",
      top: "50% 12%",
      bottom: "50% 88%",
      left: "12% 50%",
      right: "88% 50%",
      "top-left": "15% 12%",
      "top-center": "50% 12%",
      "top-right": "85% 12%",
      "middle-left": "12% 50%",
      "middle-right": "88% 50%",
      "bottom-left": "15% 88%",
      "bottom-center": "50% 88%",
      "bottom-right": "85% 88%",
      tile: "50% 50%",
    };
    const [x, y] = (map[pos] ?? "50% 50%").split(" ");
    return {
      left: x,
      top: y,
      opacity: opacity / 100,
      transform: `translate(-50%, -50%) rotate(${position === "diagonal" && rotation === 0 ? 45 : rotation}deg)`,
      color,
      fontSize: `${Math.max(14, Math.min(42, fontSize * 0.45))}px`,
      fontFamily:
        font === "times" ? "Times New Roman, Times, serif" : font === "courier" ? "Courier New, monospace" : "Helvetica, Arial, sans-serif",
      fontWeight: bold ? 700 : 400,
      fontStyle: italic ? "italic" : "normal",
    } as const;
  }, [position, opacity, rotation, color, fontSize, font, bold, italic]);

  // Any change to the inputs makes the stamped preview stale: drop it while rendering
  // (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
  const previewInputs: readonly unknown[] = [
    files, markType, text, font, bold, italic, fontSize, color, imageFiles, imageScale, opacity, position, rotation,
    pageMode, selection.selected,
  ];
  const [previewInputsSeen, setPreviewInputsSeen] = useState(previewInputs);
  if (previewInputs.some((value, index) => !Object.is(value, previewInputsSeen[index]))) {
    setPreviewInputsSeen(previewInputs);
    setPreviewBlob(null);
  }

  function updateFiles(next: File[]) {
    setFiles(next);
    selection.clear();
    setLoadError(null);
    setPreviewBlob(null);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  function handlePreviewError(error: unknown) {
    if (isPdfLoadError(error)) {
      if (error.code === "password-required" || error.code === "encrypted") {
        setLoadError("This PDF is password-protected. Remove the password, then upload it again.");
        return;
      }
      if (error.code === "corrupted" || error.code === "not-a-pdf") {
        setLoadError("This file is corrupted or not a valid PDF.");
        return;
      }
    }
    setLoadError(getErrorMessage(error, "Could not open this PDF."));
  }

  function buildOptions() {
    const common = {
      opacity: opacity / 100,
      position,
      rotation: position === "diagonal" ? (rotation === 0 ? 45 : rotation) : rotation,
      pages: pageMode === "selected" ? selection.selected : undefined,
    };
    if (markType === "text") {
      return {
        type: "text" as const,
        text,
        fontSize,
        color,
        font,
        bold,
        italic,
        ...common,
      };
    }
    return {
      type: "image" as const,
      image: imageFile!,
      scale: imageScale / 100,
      ...common,
    };
  }

  async function handlePreview() {
    if (!file || !ready) return;
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const stamped = await addWatermark(file, buildOptions());
      setPreviewBlob(stamped.blob);
    } catch (error) {
      setPreviewError(getErrorMessage(error, "Could not build a watermark preview."));
    } finally {
      setPreviewBusy(false);
    }
  }

  async function handleApply() {
    if (!file || !ready) return;
    const output = await proc.run(async () => {
      proc.setProgress(10, "Applying watermark with pdf-lib…");
      const stamped = await addWatermark(file, buildOptions());
      proc.setProgress(90, "Saving PDF…");
      return stamped;
    });
    if (output) {
      setResult(output);
      setPreviewBlob(null);
    }
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setImageFiles([]);
    setResult(null);
    setPreviewBlob(null);
    setLoadError(null);
    setPreviewError(null);
    selection.clear();
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Add Watermark to PDF"
          intro="Stamp a text or logo watermark onto your PDF with full control over font, color, opacity, rotation and position — applied with pdf-lib so the original page content stays intact."
          steps={[
            "Upload a PDF and review the page preview.",
            "Choose text or image watermark. Set font, size, color, opacity (0–100%), rotation and position (including diagonal).",
            "Apply to all pages or only a selection. Use Preview watermark to inspect the real stamped PDF before downloading.",
            "Press Apply watermark, then download the final file.",
          ]}
          tips={[
            "Opacity 15–35% keeps content readable while the mark stays visible.",
            "Use a transparent PNG for logos so no white box appears.",
            "Diagonal (45°) center is the classic confidential look; Tile repeats the mark across each page.",
            "Preview runs the same pdf-lib path as the download, so positioning and transparency match.",
          ]}
          faqs={[
            {
              question: "Does the watermark match the download?",
              answer:
                "Yes. Preview and Apply both use pdf-lib with the same opacity, rotation and position settings.",
            },
            {
              question: "Can I watermark only some pages?",
              answer: "Yes. Switch to Selected pages and click thumbnails or type ranges such as 1-3, 5.",
            },
            {
              question: "Is the original content preserved?",
              answer:
                "Yes. The watermark is drawn on top of existing pages. Text, images and vectors underneath are not re-encoded away.",
            },
            {
              question: "Is my PDF uploaded?",
              answer: "No. Watermarking runs entirely in your browser.",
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
                <ChoiceGroup
                  legend="Watermark type"
                  value={markType}
                  onChange={setMarkType}
                  disabled={busy}
                  columnsClassName="sm:grid-cols-2"
                  options={[
                    { value: "text", label: "Text", description: "Custom words, font and color." },
                    { value: "image", label: "Image", description: "PNG or JPG logo / stamp." },
                  ]}
                />

                {markType === "text" ? (
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Input
                      wrapperClassName="sm:col-span-2"
                      label="Watermark text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      maxLength={80}
                      disabled={busy}
                      error={text.trim().length === 0 ? "Enter the text to stamp on each page." : undefined}
                    />
                    <Select
                      label="Font"
                      value={font}
                      onChange={(e) => setFont(e.target.value as WatermarkFont)}
                      disabled={busy}
                    >
                      <option value="helvetica">Helvetica (sans-serif)</option>
                      <option value="times">Times (serif)</option>
                      <option value="courier">Courier (mono)</option>
                    </Select>
                    <div className="flex flex-wrap items-end gap-4 pb-1">
                      <label className="flex items-center gap-2 text-sm text-navy">
                        <input
                          type="checkbox"
                          checked={bold}
                          onChange={(e) => setBold(e.target.checked)}
                          disabled={busy}
                          className="size-4 accent-blue"
                        />
                        Bold
                      </label>
                      <label className="flex items-center gap-2 text-sm text-navy">
                        <input
                          type="checkbox"
                          checked={italic}
                          onChange={(e) => setItalic(e.target.checked)}
                          disabled={busy}
                          className="size-4 accent-blue"
                        />
                        Italic
                      </label>
                    </div>
                    <div>
                      <label htmlFor="wm-size" className="mb-1.5 flex justify-between text-sm font-semibold text-navy">
                        <span>Font size</span>
                        <span className="tabular-nums text-blue">{fontSize} pt</span>
                      </label>
                      <input
                        id="wm-size"
                        type="range"
                        min={12}
                        max={160}
                        step={2}
                        value={fontSize}
                        onChange={(e) => setFontSize(Number(e.target.value))}
                        disabled={busy}
                        className="h-11 w-full accent-blue"
                      />
                    </div>
                    <div>
                      <label htmlFor="wm-color" className="mb-1.5 block text-sm font-semibold text-navy">
                        Text color
                      </label>
                      <input
                        id="wm-color"
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        disabled={busy}
                        className="h-11 w-full cursor-pointer rounded-xl border border-border-strong bg-white p-1"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <FileUploader
                      accept={IMAGE_ACCEPT}
                      maxFiles={1}
                      maxFileSizeMB={10}
                      value={imageFiles}
                      onChange={setImageFiles}
                      disabled={busy}
                      title="Add PNG or JPG watermark"
                      transferKey=""
                    />
                    <div>
                      <label htmlFor="wm-scale" className="mb-1.5 flex justify-between text-sm font-semibold text-navy">
                        <span>Image width (% of page)</span>
                        <span className="tabular-nums text-blue">{imageScale}%</span>
                      </label>
                      <input
                        id="wm-scale"
                        type="range"
                        min={5}
                        max={100}
                        step={5}
                        value={imageScale}
                        onChange={(e) => setImageScale(Number(e.target.value))}
                        disabled={busy}
                        className="h-11 w-full accent-blue"
                      />
                    </div>
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="wm-opacity" className="mb-1.5 flex justify-between text-sm font-semibold text-navy">
                      <span>Opacity</span>
                      <span className="tabular-nums text-blue">{opacity}%</span>
                    </label>
                    <input
                      id="wm-opacity"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                      disabled={busy}
                      className="h-11 w-full accent-blue"
                    />
                    <p className="text-xs text-muted">0% invisible · 100% solid</p>
                  </div>
                  <div>
                    <label htmlFor="wm-rotation" className="mb-1.5 flex justify-between text-sm font-semibold text-navy">
                      <span>Rotation</span>
                      <span className="tabular-nums text-blue">{rotation}°</span>
                    </label>
                    <input
                      id="wm-rotation"
                      type="range"
                      min={-90}
                      max={90}
                      step={1}
                      value={rotation}
                      onChange={(e) => setRotation(Number(e.target.value))}
                      disabled={busy}
                      className="h-11 w-full accent-blue"
                    />
                    {position === "diagonal" && (
                      <p className="text-xs text-muted">Diagonal defaults to 45° — you can fine-tune the angle here.</p>
                    )}
                  </div>
                  <Select
                    label="Position"
                    value={position}
                    onChange={(e) => {
                      const next = e.target.value as WatermarkPosition;
                      setPosition(next);
                      if (next === "diagonal") setRotation(45);
                    }}
                    disabled={busy}
                  >
                    {POSITIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                  <ChoiceGroup
                    legend="Pages"
                    value={pageMode}
                    onChange={setPageMode}
                    disabled={busy}
                    columnsClassName="sm:grid-cols-2"
                    options={[
                      { value: "all", label: "All pages", description: "Stamp every page." },
                      { value: "selected", label: "Selected pages", description: "Pick pages below." },
                    ]}
                  />
                </div>

                {pageMode === "selected" && (
                  <PageSelectionPanel
                    file={file}
                    selection={selection}
                    label="Pages to watermark"
                    hint="Click thumbnails or type ranges such as 1-3, 5."
                    disabled={busy}
                    onPreviewError={handlePreviewError}
                  />
                )}

                {pageMode === "all" && (
                  <div className="relative">
                    <p className="mb-2 text-sm font-semibold text-navy">Document preview</p>
                    <PdfPreview file={file} maxPages={6} thumbnailWidth={130} onError={handlePreviewError} />
                    {/* Approximate live overlay on the first tile for quick feedback */}
                    <div
                      className="pointer-events-none absolute top-[2.75rem] left-0 hidden h-[130px] w-[130px] overflow-hidden rounded-xl sm:block"
                      aria-hidden="true"
                    >
                      {markType === "text" ? (
                        <span
                          className="absolute max-w-[90%] truncate whitespace-nowrap select-none"
                          style={overlayStyle}
                        >
                          {text || " "}
                        </span>
                      ) : (
                        imageFile && (
                          <BlobImage
                            blob={imageFile}
                            alt=""
                            className="absolute max-h-[55%] max-w-[55%] object-contain"
                            style={{
                              left: overlayStyle.left,
                              top: overlayStyle.top,
                              opacity: overlayStyle.opacity,
                              transform: overlayStyle.transform,
                            }}
                          />
                        )
                      )}
                    </div>
                  </div>
                )}

                {previewError && (
                  <Alert variant="warning" title="Preview failed" onDismiss={() => setPreviewError(null)}>
                    {previewError}
                  </Alert>
                )}

                {previewBlob && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-navy">Watermark preview (actual pdf-lib output)</p>
                    <PdfPreview file={previewBlob} maxPages={8} thumbnailWidth={140} />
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
          successTitle="Watermark added!"
          successMessage={
            result &&
            `${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"} · ${formatBytes(result.blob.size)} · content preserved`
          }
          actions={
            result && (
              <ResultButtons
                onDownload={() =>
                  downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-watermarked.pdf`)
                }
                downloadLabel="Download watermarked PDF"
                onReset={reset}
                resetLabel="Watermark another PDF"
              />
            )
          }
        />

        {done && result && <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />}

        {!done && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              variant="outline"
              onClick={handlePreview}
              loading={previewBusy}
              disabled={!ready || busy}
              leftIcon={<Eye className="size-5" aria-hidden="true" />}
            >
              Preview watermark
            </Button>
            <Button
              size="lg"
              onClick={handleApply}
              loading={proc.status === "processing"}
              disabled={!ready || busy}
              leftIcon={<Droplets className="size-5" aria-hidden="true" />}
            >
              Apply watermark
            </Button>
          </div>
        )}
      </div>
    </ToolShell>
  );
}

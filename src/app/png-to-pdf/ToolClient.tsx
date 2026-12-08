"use client";

import { useEffect, useMemo, useState } from "react";
import { FileImage } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  pngToPdf,
  MARGIN_PRESETS_MM,
  type ImageFitMode,
  type ImageOrientation,
  type ImagePageSize,
} from "@/lib/pdf/pngToPdf";
import type { PdfResult } from "@/lib/pdf/types";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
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
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("png-to-pdf")!;
type MarginKey = keyof typeof MARGIN_PRESETS_MM;

function PngThumb({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let objectUrl = "";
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
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- local blob URL
    <img src={url} alt={file.name} className="aspect-square size-full object-contain bg-surface p-2" />
  ) : null;
}

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<ImagePageSize>("a4");
  const [orientation, setOrientation] = useState<ImageOrientation>("auto");
  const [margin, setMargin] = useState<MarginKey>("small");
  const [fit, setFit] = useState<"fit" | "fill">("fit");
  const [customWidth, setCustomWidth] = useState("210");
  const [customHeight, setCustomHeight] = useState("297");
  const [customUnit, setCustomUnit] = useState<"mm" | "in">("mm");
  const [result, setResult] = useState<PdfResult | null>(null);
  const proc = useToolProcess();

  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;
  const totalSize = useMemo(() => files.reduce((sum, file) => sum + file.size, 0), [files]);
  const customValid =
    pageSize !== "custom" ||
    (Number(customWidth) > 0 &&
      Number(customHeight) > 0 &&
      Number.isFinite(Number(customWidth)) &&
      Number.isFinite(Number(customHeight)));

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    if (proc.status === "error" || proc.status === "success") proc.reset();
  }

  async function handleConvert() {
    if (!files.length || !customValid) return;
    const output = await proc.run((signal) =>
      pngToPdf(files, {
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
        onProgress: (progress, message) => proc.setProgress(progress, message),
      }),
    );
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
  }

  const outputName = files.length === 1 ? `${getBaseName(files[0].name)}.pdf` : `png-images-${files.length}p.pdf`;

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="PNG to PDF"
          intro="Combine one or many PNG images into a real PDF. Reorder pages, control paper size and margins, and keep transparent PNG detail sharp."
          steps={[
            "Upload PNG files and use the arrows to arrange their page order.",
            "Choose A4, A3, Letter, custom dimensions, or fit each page to its image.",
            "Set orientation, margins and Fit or Fill placement.",
            "Convert, preview the PDF, and download it.",
          ]}
          tips={[
            "Fit shows the entire PNG; Fill may crop edges to cover the page.",
            "Automatic orientation follows each image's shape.",
            "PNG files are embedded directly without JPEG recompression.",
          ]}
          faqs={[
            { question: "Can I reorder images?", answer: "Yes. Use the controls in the file list before converting." },
            { question: "Is transparency preserved?", answer: "PNG alpha is embedded by pdf-lib; PDF viewers composite it on the page." },
            { question: "Are files uploaded?", answer: "No. The PDF is built entirely in your browser." },
            { question: "Can I add JPG files here?", answer: "This tool accepts PNG files. Use JPG to PDF for JPEG images, or convert them to PNG before adding them." },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && (
          <>
            <FileUploader
              tool={tool}
              value={files}
              onChange={updateFiles}
              reorderable
              disabled={busy}
              title="Drop PNG images here"
              description="PNG only — add up to 100 images, then reorder them."
            />

            {files.length > 0 && (
              <div className="space-y-5">
                <p className="text-sm text-muted">{files.length} {files.length === 1 ? "image" : "images"} · {formatBytes(totalSize)}</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6" aria-label="PNG previews">
                  {files.map((file, index) => (
                    <div key={`${file.name}:${file.size}:${file.lastModified}`} className="overflow-hidden rounded-xl border border-border bg-white">
                      <PngThumb file={file} />
                      <p className="truncate border-t border-border p-2 text-xs text-navy" title={file.name}>
                        {index + 1}. {file.name}
                      </p>
                    </div>
                  ))}
                </div>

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
                      { value: "fit", label: "Fit to image", description: "Page matches each PNG" },
                    ]}
                  />
                  {pageSize === "custom" && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Input label="Width" type="number" min={1} value={customWidth} onChange={(event) => setCustomWidth(event.target.value)} disabled={busy} />
                      <Input label="Height" type="number" min={1} value={customHeight} onChange={(event) => setCustomHeight(event.target.value)} disabled={busy} />
                      <Select label="Unit" value={customUnit} onChange={(event) => setCustomUnit(event.target.value as "mm" | "in")} disabled={busy}>
                        <option value="mm">Millimetres</option>
                        <option value="in">Inches</option>
                      </Select>
                      {!customValid && <p className="text-sm text-error sm:col-span-3">Enter positive width and height values.</p>}
                    </div>
                  )}
                  <div className="grid gap-5 sm:grid-cols-3">
                    <Select label="Orientation" value={orientation} onChange={(event) => setOrientation(event.target.value as ImageOrientation)} disabled={busy || pageSize === "fit"}>
                      <option value="auto">Automatic</option>
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </Select>
                    <Select label="Margin" value={margin} onChange={(event) => setMargin(event.target.value as MarginKey)} disabled={busy}>
                      <option value="none">None</option>
                      <option value="small">Small (10 mm)</option>
                      <option value="medium">Medium (20 mm)</option>
                      <option value="large">Large (30 mm)</option>
                    </Select>
                    <Select label="Image placement" value={fit} onChange={(event) => setFit(event.target.value as "fit" | "fill")} disabled={busy || pageSize === "fit"}>
                      <option value="fit">Fit — show entire image</option>
                      <option value="fill">Fill — cover page</option>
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
          successMessage={result && `${result.pageCount} ${result.pageCount === 1 ? "page" : "pages"} · ${formatBytes(result.blob.size)}`}
          actions={result && (
            <ResultButtons
              onDownload={() => downloadBlob(result.blob, outputName)}
              downloadLabel="Download PDF"
              onReset={reset}
              resetLabel="Convert more PNGs"
            />
          )}
        />

        {done && result && <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />}

        {!done && (
          <div className="space-y-3">
            {!files.length && <Alert variant="info" title="No PNG images yet">Add at least one PNG to create a PDF.</Alert>}
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={handleConvert} loading={busy} disabled={!files.length || !customValid || busy} leftIcon={<FileImage className="size-5" aria-hidden="true" />}>
                Convert to PDF
              </Button>
              {busy && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
            </div>
          </div>
        )}
      </div>
    </ToolShell>
  );
}

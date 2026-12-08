"use client";

import { useMemo, useState } from "react";
import { Scaling } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  resizePdf,
  resolveResizeDimensions,
  type ResizeOrientation,
  type ResizePageSize,
} from "@/lib/pdf/resizePdf";
import type { PdfResult } from "@/lib/pdf/types";
import { getErrorMessage } from "@/lib/pdf/loadPdf";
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

const tool = getToolBySlug("resize-pdf")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<ResizePageSize>("a4");
  const [orientation, setOrientation] = useState<ResizeOrientation>("portrait");
  const [customWidth, setCustomWidth] = useState(210);
  const [customHeight, setCustomHeight] = useState(297);
  const [unit, setUnit] = useState<"mm" | "in">("mm");
  const [margin, setMargin] = useState(10);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const proc = useToolProcess();
  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && !!result;

  const dimensions = useMemo(() => {
    try {
      return resolveResizeDimensions({
        pageSize,
        orientation,
        customSize: { width: customWidth, height: customHeight, unit },
      });
    } catch {
      return null;
    }
  }, [pageSize, orientation, customWidth, customHeight, unit]);
  const dimensionLabel = dimensions
    ? `${((dimensions.width * 25.4) / 72).toFixed(1)} × ${((dimensions.height * 25.4) / 72).toFixed(1)} mm (${(dimensions.width / 72).toFixed(2)} × ${(dimensions.height / 72).toFixed(2)} in)`
    : "Enter valid dimensions";

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    setPreviewError(null);
    proc.reset();
  }

  async function handleResize() {
    if (!file || !dimensions) return;
    const output = await proc.run(async () => {
      proc.setProgress(15, "Scaling pages proportionally…");
      const resized = await resizePdf(file, {
        pageSize,
        orientation,
        customSize: { width: customWidth, height: customHeight, unit },
        margin,
        marginUnit: unit,
      });
      proc.setProgress(90, "Saving resized PDF…");
      return resized;
    });
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
    setPreviewError(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Resize PDF"
          intro="Change every PDF page to a standard or custom MediaBox while fitting the original page proportionally inside your chosen margins."
          steps={[
            "Upload one PDF and choose A4, A3, A5, Letter, Legal or a custom size.",
            "Choose portrait or landscape and set an equal margin around the content.",
            "Check the exact target dimensions and preview the source pages.",
            "Resize and download the newly scaled PDF.",
          ]}
          tips={[
            "Content is fitted proportionally, so it is never stretched.",
            "Extra room becomes white space when source and target aspect ratios differ.",
            "Use zero margins for the largest possible content.",
            "Interactive fields and annotations may not carry over because each page is rebuilt as page content.",
          ]}
          faqs={[
            { question: "Will content be cropped?", answer: "No. Fit mode keeps the complete original page visible inside the target page and margins." },
            { question: "Does resizing reduce image quality?", answer: "No rasterization is performed. Existing text and vector page content remains vector-based." },
            { question: "What happens to page orientation?", answer: "The original visible orientation is preserved while the new page uses your portrait or landscape setting." },
            { question: "Can I use a custom size?", answer: "Yes. Enter width and height in millimetres or inches." },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}
        {!done && file && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Select label="Target page size" value={pageSize} onChange={(event) => setPageSize(event.target.value as ResizePageSize)} disabled={busy}>
                <option value="a4">A4</option><option value="a3">A3</option><option value="a5">A5</option>
                <option value="letter">Letter</option><option value="legal">Legal</option><option value="custom">Custom</option>
              </Select>
              <ChoiceGroup
                legend="Orientation"
                value={orientation}
                onChange={setOrientation}
                disabled={busy}
                columnsClassName="grid-cols-2"
                options={[
                  { value: "portrait", label: "Portrait", description: "Taller than wide." },
                  { value: "landscape", label: "Landscape", description: "Wider than tall." },
                ]}
              />
              {pageSize === "custom" && (
                <>
                  <Input label={`Width (${unit})`} type="number" min="0.5" step="0.1" value={customWidth} onChange={(event) => setCustomWidth(Number(event.target.value))} disabled={busy} />
                  <Input label={`Height (${unit})`} type="number" min="0.5" step="0.1" value={customHeight} onChange={(event) => setCustomHeight(Number(event.target.value))} disabled={busy} />
                  <Select label="Custom size unit" value={unit} onChange={(event) => setUnit(event.target.value as "mm" | "in")} disabled={busy}>
                    <option value="mm">Millimetres</option><option value="in">Inches</option>
                  </Select>
                </>
              )}
              <Input label={`Margin (${unit})`} type="number" min="0" step="0.5" value={margin} onChange={(event) => setMargin(Number(event.target.value))} disabled={busy} />
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4">
              <p className="text-sm font-bold text-navy">Target page preview</p>
              <p className="mt-1 text-sm text-navy-soft">{dimensionLabel}</p>
              <p className="mt-1 text-xs text-muted">Original content is centered and fitted inside {margin} {unit} margins.</p>
            </div>
            {previewError && <Alert variant="error">{previewError}</Alert>}
            <PdfPreview file={file} maxPages={8} thumbnailWidth={140} onError={(error) => setPreviewError(getErrorMessage(error, "Could not preview this PDF."))} />
          </>
        )}
        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="PDF resized"
          successMessage={result && `${result.pageCount} pages · ${dimensionLabel} · ${formatBytes(result.blob.size)}`}
          actions={result && <ResultButtons onDownload={() => downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-resized.pdf`)} downloadLabel="Download resized PDF" onReset={reset} resetLabel="Resize another PDF" />}
        />
        {done && result && <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />}
        {!done && file && (
          <Button size="lg" onClick={handleResize} loading={busy} disabled={!dimensions || !!previewError} leftIcon={<Scaling className="size-5" aria-hidden="true" />}>
            Resize PDF
          </Button>
        )}
      </div>
    </ToolShell>
  );
}

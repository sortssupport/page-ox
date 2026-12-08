"use client";

import { useState } from "react";
import { Layers } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { flattenPdf, type FlattenPdfResult } from "@/lib/pdf/flatten";
import { getErrorMessage } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("flatten-pdf")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<FlattenPdfResult | null>(null);
  const proc = useToolProcess();
  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && !!result;

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    setLoadError(null);
    proc.reset();
  }

  async function handleFlatten() {
    if (!file || loadError) return;
    const output = await proc.run(async () => {
      proc.setProgress(15, "Flattening form fields and supported annotations…");
      const flattened = await flattenPdf(file);
      proc.setProgress(90, "Saving flattened PDF…");
      return flattened;
    });
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
    setLoadError(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Flatten PDF"
          intro="Burn supported form-field and annotation appearances into page content so they keep their current look but are no longer interactive."
          steps={[
            "Upload an unlocked PDF and inspect its source preview.",
            "Confirm that you want supported interactive elements made non-editable.",
            "Flatten the PDF with pdf-lib.",
            "Review the result preview and download the new file.",
          ]}
          tips={[
            "Keep the original file if you may need to edit form values later.",
            "AcroForm fields with valid appearance streams are flattened by pdf-lib.",
            "Supported non-widget annotations are flattened only when they have a normal appearance stream.",
            "Unsupported annotations are retained rather than removed, preventing silent loss of visible information.",
          ]}
          faqs={[
            { question: "Will form fields still be editable?", answer: "No. Successfully flattened fields become ordinary page content and cannot be filled or changed as form controls." },
            { question: "Are all annotations flattened?", answer: "No. pdf-lib has complete support for AcroForm fields, but arbitrary annotation types vary. This tool burns annotations with usable normal appearance streams and leaves unsupported ones intact." },
            { question: "Does flattening make a PDF secure?", answer: "No. It removes supported interactivity, but it does not encrypt, redact or prevent content extraction." },
            { question: "What about XFA forms or signatures?", answer: "Dynamic XFA forms are not fully supported by pdf-lib. Digital signatures will generally become invalid whenever a PDF is modified and saved." },
            { question: "Is visible page content preserved?", answer: "Existing page content is preserved and the document is re-saved. Unsupported annotations remain interactive instead of being silently deleted." },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}
        {!done && file && (
          <>
            <Alert variant="warning" title="Flattening is not reversible">
              Flattened form fields may no longer be edited. Keep your original PDF if you may need to change its values.
            </Alert>
            {loadError && <Alert variant="error">{loadError}</Alert>}
            <PdfPreview file={file} maxPages={12} thumbnailWidth={140} onError={(error) => setLoadError(getErrorMessage(error, "Could not open this PDF."))} />
          </>
        )}
        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="PDF flattened"
          successMessage={
            result &&
            `${result.flattenedFields} form fields and ${result.flattenedAnnotations} supported annotations flattened${result.remainingAnnotations ? ` · ${result.remainingAnnotations} unsupported annotations retained` : ""} · ${formatBytes(result.blob.size)}`
          }
          actions={result && <ResultButtons onDownload={() => downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-flattened.pdf`)} downloadLabel="Download flattened PDF" onReset={reset} resetLabel="Flatten another PDF" />}
        />
        {done && result && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold tracking-wide text-navy uppercase">Flattened PDF preview</h2>
            <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />
          </div>
        )}
        {!done && file && (
          <Button size="lg" onClick={handleFlatten} loading={busy} disabled={!!loadError} leftIcon={<Layers className="size-5" aria-hidden="true" />}>
            Flatten PDF
          </Button>
        )}
      </div>
    </ToolShell>
  );
}

"use client";

import { useState } from "react";
import { TextCursorInput } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { addHeaderFooter, type HeaderFooterAlignment } from "@/lib/pdf/headerFooter";
import type { PdfResult } from "@/lib/pdf/types";
import { getErrorMessage } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { usePageSelection } from "@/hooks/usePageSelection";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ChoiceGroup } from "@/components/tools/ChoiceGroup";
import { FileUploader } from "@/components/tools/FileUploader";
import { PageSelectionPanel } from "@/components/tools/PageSelectionPanel";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("header-footer-pdf")!;
type PageMode = "all" | "selected";

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const [pageNumberFormat, setPageNumberFormat] = useState("Page {n} of {total}");
  const [includeDate, setIncludeDate] = useState(false);
  const [fontSize, setFontSize] = useState(10);
  const [color, setColor] = useState("#334155");
  const [alignment, setAlignment] = useState<HeaderFooterAlignment>("center");
  const [pageMode, setPageMode] = useState<PageMode>("all");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const selection = usePageSelection();
  const proc = useToolProcess();
  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && !!result;
  const hasContent = !!headerText.trim() || !!footerText.trim() || showPageNumbers || includeDate;
  const ready = !!file && !loadError && hasContent && (pageMode === "all" || (!!selection.selected.length && !selection.error));

  function updateFiles(next: File[]) {
    setFiles(next);
    setResult(null);
    setLoadError(null);
    selection.clear();
    proc.reset();
  }

  async function handleApply() {
    if (!file || !ready) return;
    const output = await proc.run(async () => {
      proc.setProgress(15, "Drawing headers and footers…");
      const stamped = await addHeaderFooter(file, {
        headerText,
        footerText,
        showPageNumbers,
        pageNumberFormat,
        includeDate,
        fontSize,
        color,
        alignment,
        pages: pageMode === "selected" ? selection.selected : undefined,
      });
      proc.setProgress(90, "Saving PDF…");
      return stamped;
    });
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
    setLoadError(null);
    selection.clear();
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Header and Footer PDF"
          intro="Draw custom text, dates and page numbers directly onto all or selected PDF pages with pdf-lib."
          steps={[
            "Upload a PDF and enter optional header and footer text.",
            "Choose a page-number format, date, font size, color and alignment.",
            "Apply to every page or select pages by ranges and thumbnails.",
            "Process the PDF, inspect the result preview and download it.",
          ]}
          tips={[
            "Use {n}, {total} and {date} tokens in either custom text field.",
            "Keep text short enough to fit the page width.",
            "A 9–12 pt font usually works well for standard documents.",
            "Headers and footers are added as visible page content, not editable form fields.",
          ]}
          faqs={[
            { question: "Can I number only selected pages?", answer: "Yes. Select pages to stamp; {n} still uses each page’s actual document number." },
            { question: "What page-number formats work?", answer: "Use any text with {n} and {total}, such as {n}, Page {n}, or Page {n} of {total}." },
            { question: "Can I add a date?", answer: "Yes. Enable the date option or put {date} in the header or footer text." },
            { question: "Which characters are supported?", answer: "This version uses PDF’s standard Helvetica font and supports Latin/WinAnsi text." },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}
        {!done && file && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input wrapperClassName="sm:col-span-2" label="Header text" value={headerText} onChange={(event) => setHeaderText(event.target.value)} placeholder="Optional — supports {n}, {total}, {date}" maxLength={150} disabled={busy} />
              <Input wrapperClassName="sm:col-span-2" label="Footer text" value={footerText} onChange={(event) => setFooterText(event.target.value)} placeholder="Optional — supports {n}, {total}, {date}" maxLength={150} disabled={busy} />
              <label className="flex items-center gap-2 text-sm font-semibold text-navy">
                <input type="checkbox" checked={showPageNumbers} onChange={(event) => setShowPageNumbers(event.target.checked)} disabled={busy} className="size-4 accent-blue" />
                Add page numbers
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold text-navy">
                <input type="checkbox" checked={includeDate} onChange={(event) => setIncludeDate(event.target.checked)} disabled={busy} className="size-4 accent-blue" />
                Add current date
              </label>
              {showPageNumbers && <Input label="Page-number format" value={pageNumberFormat} onChange={(event) => setPageNumberFormat(event.target.value)} hint="Tokens: {n} and {total}" disabled={busy} />}
              <Input label="Font size (pt)" type="number" min="6" max="72" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} disabled={busy} />
              <div>
                <label htmlFor="hf-color" className="mb-1.5 block text-sm font-semibold text-navy">Text color</label>
                <input id="hf-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} disabled={busy} className="h-11 w-full rounded-xl border border-border-strong bg-white p-1" />
              </div>
              <ChoiceGroup
                legend="Alignment"
                value={alignment}
                onChange={setAlignment}
                disabled={busy}
                columnsClassName="grid-cols-3"
                options={[
                  { value: "left", label: "Left", description: "" },
                  { value: "center", label: "Center", description: "" },
                  { value: "right", label: "Right", description: "" },
                ]}
              />
              <ChoiceGroup
                legend="Pages"
                value={pageMode}
                onChange={setPageMode}
                disabled={busy}
                columnsClassName="grid-cols-2"
                options={[
                  { value: "all", label: "All pages", description: "Stamp every page." },
                  { value: "selected", label: "Selected", description: "Choose pages below." },
                ]}
              />
            </div>
            {pageMode === "selected" ? (
              <PageSelectionPanel file={file} selection={selection} label="Pages to update" disabled={busy} onPreviewError={(error) => setLoadError(getErrorMessage(error, "Could not open this PDF."))} />
            ) : (
              <PdfPreview file={file} maxPages={8} thumbnailWidth={140} onError={(error) => setLoadError(getErrorMessage(error, "Could not open this PDF."))} />
            )}
            {loadError && <Alert variant="error">{loadError}</Alert>}
          </>
        )}
        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Headers and footers added"
          successMessage={result && `${result.pageCount} pages · ${formatBytes(result.blob.size)}`}
          actions={result && <ResultButtons onDownload={() => downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-header-footer.pdf`)} downloadLabel="Download updated PDF" onReset={reset} resetLabel="Update another PDF" />}
        />
        {done && result && <PdfPreview file={result.blob} maxPages={40} thumbnailWidth={140} />}
        {!done && file && (
          <Button size="lg" onClick={handleApply} loading={busy} disabled={!ready} leftIcon={<TextCursorInput className="size-5" aria-hidden="true" />}>
            Add header and footer
          </Button>
        )}
      </div>
    </ToolShell>
  );
}

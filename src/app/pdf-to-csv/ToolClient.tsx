"use client";

import { useState } from "react";
import { TableProperties } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  exportCsvTables,
  pdfToCsv,
  type CsvDelimiter,
  type PdfToCsvResult,
} from "@/lib/pdf/pdfToCsv";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import { downloadBlob, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { FileUploader } from "@/components/tools/FileUploader";
import { PdfPreview } from "@/components/tools/PdfPreview";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("pdf-to-csv")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [columnThreshold, setColumnThreshold] = useState(22);
  const [columnCount, setColumnCount] = useState("");
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(",");
  const [ocr, setOcr] = useState(false);
  const [result, setResult] = useState<PdfToCsvResult | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = proc.status === "processing";
  const done = proc.status === "success" && result !== null;

  function updateFiles(next: File[]) {
    setFiles(next);
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
    setResult(null);
    proc.reset();
  }

  function handlePdfError(error: unknown) {
    if (isPdfLoadError(error)) {
      if (error.code === "password-required" || error.code === "incorrect-password") {
        setNeedsPassword(true);
        setLoadError(error.code === "incorrect-password" ? "The password is incorrect." : null);
        return;
      }
      if (error.code === "corrupted" || error.code === "not-a-pdf") {
        setLoadError("This file is corrupted or not a valid PDF.");
        return;
      }
    }
    setLoadError(getErrorMessage(error, "Could not read this PDF."));
  }

  async function handleExtract() {
    if (!file) return;
    setLoadError(null);
    const output = await proc.run(async (signal) => {
      try {
        return await pdfToCsv(file, {
          password: password || undefined,
          columnThreshold,
          columnCount: columnCount ? Number(columnCount) : undefined,
          ocr,
          signal,
          onProgress: (progress, message) => proc.setProgress(progress, message),
        });
      } catch (error) {
        handlePdfError(error);
        throw error;
      }
    });
    if (output) setResult(output);
  }

  async function handleDownload() {
    if (!result || !file) return;
    try {
      const output = await exportCsvTables(result.tables, getBaseName(file.name), delimiter);
      downloadBlob(output.blob, output.filename);
    } catch (error) {
      proc.setError(getErrorMessage(error, "Could not create the CSV download."));
    }
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setResult(null);
    setPassword("");
    setNeedsPassword(false);
    setLoadError(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="PDF to CSV"
          intro="Extract table-shaped text using PDF.js coordinates, cluster it into rows and columns, preview the result, and export one CSV or a ZIP for multiple tables."
          steps={[
            "Upload a PDF with selectable table text, or enable OCR for scanned pages.",
            "Adjust the column proximity threshold. Optionally force an exact column count.",
            "Extract tables and inspect every detected HTML preview.",
            "Choose a CSV delimiter and download one CSV, or a ZIP when several tables are found.",
          ]}
          tips={[
            "Lower the threshold when nearby columns merge; raise it when one column splits into several.",
            "A forced column count is useful when every table has the same known width.",
            "OCR is best effort. Proofread numbers, punctuation and column alignment from scanned pages.",
          ]}
          faqs={[
            {
              question: "How are tables detected?",
              answer:
                "Text items are positioned with PDF.js, grouped by baseline, then clustered by recurring X positions. Vertical gaps separate multiple tables.",
            },
            {
              question: "Is CSV quoting correct?",
              answer: "Yes. Values containing the delimiter, quotes or line breaks are quoted, and embedded quotes are doubled.",
            },
            {
              question: "Why was a paragraph not exported?",
              answer:
                "The detector requires at least two rows and two recurring columns, which intentionally excludes ordinary single-column prose.",
            },
            {
              question: "Can scanned tables be converted?",
              answer:
                "Enable OCR for scanned pages. Recognition is best effort, so review the preview for digit, punctuation and column errors before using the CSV.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}

        {loadError && <Alert variant="warning" title="Could not read this PDF">{loadError}</Alert>}

        {!done && file && (
          <>
            {needsPassword ? (
              <Input
                type="password"
                label="PDF password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="off"
                disabled={busy}
                hint="Enter the password to extract text. It stays in this tab."
                wrapperClassName="max-w-sm"
              />
            ) : (
              <PdfPreview file={file} maxPages={8} thumbnailWidth={115} onError={handlePdfError} />
            )}

            <div className="grid gap-5 rounded-2xl border border-border bg-surface/60 p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="csv-threshold" className="mb-1.5 flex justify-between text-sm font-semibold text-navy">
                  <span>Column proximity threshold</span>
                  <span className="tabular-nums text-blue">{columnThreshold} pt</span>
                </label>
                <input
                  id="csv-threshold"
                  type="range"
                  min={4}
                  max={80}
                  value={columnThreshold}
                  onChange={(event) => setColumnThreshold(Number(event.target.value))}
                  disabled={busy}
                  className="h-11 w-full accent-blue"
                />
                <p className="text-xs text-muted">Smaller values create more columns.</p>
              </div>
              <Input
                label="Force column count (optional)"
                type="number"
                min={2}
                max={20}
                value={columnCount}
                onChange={(event) => setColumnCount(event.target.value)}
                placeholder="Auto"
                disabled={busy}
              />
              <Select
                label="CSV delimiter"
                value={delimiter}
                onChange={(event) => setDelimiter(event.target.value as CsvDelimiter)}
                disabled={busy}
              >
                <option value=",">Comma (,)</option>
                <option value=";">Semicolon (;)</option>
                <option value={"\t"}>Tab</option>
                <option value="|">Pipe (|)</option>
              </Select>
              <label className="flex cursor-pointer items-start gap-3 self-end pb-2 text-sm text-navy-soft">
                <input
                  type="checkbox"
                  checked={ocr}
                  onChange={(event) => setOcr(event.target.checked)}
                  disabled={busy}
                  className="mt-0.5 size-4 accent-blue"
                />
                <span>
                  <span className="font-semibold text-navy">OCR image-only pages</span>
                  <span className="block text-xs text-muted">Slower and less reliable than selectable text.</span>
                </span>
              </label>
            </div>
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle={result?.tables.length ? "Tables extracted!" : "Extraction finished"}
          successMessage={
            result &&
            `${result.tables.length} table${result.tables.length === 1 ? "" : "s"} across ${result.pageCount} page${result.pageCount === 1 ? "" : "s"}`
          }
          actions={result && (
            <ResultButtons
              onDownload={result.tables.length > 0 ? handleDownload : undefined}
              downloadLabel={result.tables.length > 1 ? "Download ZIP" : "Download CSV"}
              onReset={() => {
                proc.reset();
                setResult(null);
              }}
              resetLabel="Adjust detection"
            >
              <Button variant="ghost" size="lg" onClick={reset}>Use another PDF</Button>
            </ResultButtons>
          )}
        />

        {done && result && (
          <div className="space-y-5">
            {result.warnings.map((warning) => (
              <Alert key={warning} variant="warning" title="Extraction note">{warning}</Alert>
            ))}
            {result.tables.map((table, tableIndex) => (
              <section key={table.id} className="overflow-hidden rounded-2xl border border-border">
                <div className="flex items-center justify-between bg-surface px-4 py-3">
                  <h2 className="font-bold text-navy">Table {tableIndex + 1} · page {table.page}</h2>
                  <span className="text-xs text-muted">{table.rows.length} rows × {table.columnCount} columns</span>
                </div>
                <div className="max-h-96 overflow-auto">
                  <table className="min-w-full border-collapse text-left text-sm">
                    <tbody>
                      {table.rows.slice(0, 100).map((row, rowIndex) => (
                        <tr key={rowIndex} className={rowIndex === 0 ? "bg-blue-soft/40 font-semibold" : ""}>
                          {row.map((cell, cellIndex) => (
                            <td key={cellIndex} className="max-w-72 border border-border px-3 py-2 align-top">
                              {cell || <span className="text-muted">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {table.rows.length > 100 && (
                  <p className="px-4 py-2 text-xs text-muted">Preview shows 100 rows; the CSV contains all rows.</p>
                )}
              </section>
            ))}
          </div>
        )}

        {!done && file && (
          <div className="flex flex-wrap gap-3">
            <Button
              size="lg"
              onClick={handleExtract}
              loading={busy}
              disabled={busy || (needsPassword && !password) || Boolean(loadError && !needsPassword)}
              leftIcon={<TableProperties className="size-5" aria-hidden="true" />}
            >
              Extract tables
            </Button>
            {busy && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Tags } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import {
  readMetadata,
  updateMetadata,
  type EditablePdfMetadata,
  type MetadataResult,
  type PdfMetadata,
} from "@/lib/pdf/metadata";
import { getErrorMessage } from "@/lib/pdf/loadPdf";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
import { useToolProcess } from "@/hooks/useToolProcess";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FileUploader } from "@/components/tools/FileUploader";
import { ProcessStatus } from "@/components/tools/ProcessStatus";
import { ResultButtons } from "@/components/tools/ResultButtons";
import { ToolContent } from "@/components/tools/ToolContent";
import { ToolShell } from "@/components/tools/ToolShell";

const tool = getToolBySlug("edit-pdf-metadata")!;
const EMPTY_FIELDS: EditablePdfMetadata = {
  title: "",
  author: "",
  subject: "",
  keywords: "",
  creator: "",
  producer: "",
};

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [fields, setFields] = useState<EditablePdfMetadata>(EMPTY_FIELDS);
  const [original, setOriginal] = useState<PdfMetadata | null>(null);
  const [loadingMetadata, setLoadingMetadata] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<MetadataResult | null>(null);
  const proc = useToolProcess();
  const file = files[0] ?? null;
  const busy = loadingMetadata || proc.status === "processing";
  const done = proc.status === "success" && !!result;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    void readMetadata(file)
      .then((metadata) => {
        if (cancelled) return;
        setOriginal(metadata);
        setFields({
          title: metadata.title,
          author: metadata.author,
          subject: metadata.subject,
          keywords: metadata.keywords,
          creator: metadata.creator,
          producer: metadata.producer,
        });
      })
      .catch((error) => !cancelled && setLoadError(getErrorMessage(error, "Could not read PDF metadata.")))
      .finally(() => !cancelled && setLoadingMetadata(false));
    return () => {
      cancelled = true;
    };
  }, [file]);

  function updateFiles(next: File[]) {
    setFiles(next);
    setLoadingMetadata(next.length > 0);
    setFields(EMPTY_FIELDS);
    setOriginal(null);
    setResult(null);
    setLoadError(null);
    proc.reset();
  }

  function setField(key: keyof EditablePdfMetadata, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function handleSave() {
    if (!file) return;
    const output = await proc.run(async () => {
      proc.setProgress(20, "Updating document properties…");
      const updated = await updateMetadata(file, fields);
      proc.setProgress(80, "Verifying saved metadata…");
      const verified = await readMetadata(updated.blob);
      return { ...updated, metadata: verified };
    });
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setFields(EMPTY_FIELDS);
    setOriginal(null);
    setResult(null);
    setLoadError(null);
  }

  const dateLabel = (date?: Date) => (date ? date.toLocaleString() : "Not set");

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Edit PDF Metadata"
          intro="Read and update the document properties stored in the PDF Info dictionary, then verify the saved values locally."
          steps={[
            "Upload a PDF and wait for its current document properties to load.",
            "Edit title, author, subject, keywords, creator or producer.",
            "Save a new PDF; its modification date is updated automatically.",
            "Review the verification summary and download the result.",
          ]}
          tips={[
            "Separate multiple keywords with commas.",
            "Empty values are saved as empty metadata strings because pdf-lib does not expose a field-removal API.",
            "Creation date is preserved; modification date is updated.",
            "Some viewers cache properties, so reopen the downloaded file if values appear stale.",
          ]}
          faqs={[
            { question: "Does this change visible page content?", answer: "No. Only document metadata is changed." },
            { question: "Can I change creation and modification dates?", answer: "This tool preserves creation date and sets modification date when saving." },
            { question: "Why does a viewer show different properties?", answer: "Some viewers prefer XMP metadata or cache old values. This tool edits the standard Info dictionary through pdf-lib." },
            { question: "Is metadata removed when a field is blank?", answer: "The field is saved as an empty value; it may still exist in the PDF dictionary." },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}
        {loadingMetadata && <p className="text-sm text-muted">Reading existing metadata…</p>}
        {loadError && <Alert variant="error" title="Could not read metadata">{loadError}</Alert>}
        {!done && original && !loadError && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Title" value={fields.title} onChange={(event) => setField("title", event.target.value)} disabled={busy} />
              <Input label="Author" value={fields.author} onChange={(event) => setField("author", event.target.value)} disabled={busy} />
              <Input label="Subject" value={fields.subject} onChange={(event) => setField("subject", event.target.value)} disabled={busy} />
              <Input label="Keywords" value={fields.keywords} onChange={(event) => setField("keywords", event.target.value)} hint="Separate keywords with commas." disabled={busy} />
              <Input label="Creator" value={fields.creator} onChange={(event) => setField("creator", event.target.value)} disabled={busy} />
              <Input label="Producer" value={fields.producer} onChange={(event) => setField("producer", event.target.value)} disabled={busy} />
            </div>
            <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-navy-soft">
              <p><span className="font-semibold text-navy">Creation date:</span> {dateLabel(original.creationDate)}</p>
              <p className="mt-1"><span className="font-semibold text-navy">Modification date:</span> {dateLabel(original.modificationDate)}</p>
            </div>
          </>
        )}
        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Metadata saved and verified"
          successMessage={result && `Verified title “${result.metadata.title || "(empty)"}”, author “${result.metadata.author || "(empty)"}” · ${formatBytes(result.blob.size)}`}
          actions={result && <ResultButtons onDownload={() => downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-metadata.pdf`)} downloadLabel="Download updated PDF" onReset={reset} resetLabel="Edit another PDF" />}
        />
        {!done && original && (
          <Button size="lg" onClick={handleSave} loading={proc.status === "processing"} disabled={busy || !!loadError} leftIcon={<Tags className="size-5" aria-hidden="true" />}>
            Save metadata
          </Button>
        )}
      </div>
    </ToolShell>
  );
}

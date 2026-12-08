"use client";

import { useState } from "react";
import { BookmarkPlus, Save, Trash2 } from "lucide-react";
import { getToolBySlug } from "@/lib/tools";
import { readPdfBookmarks, writePdfBookmarks, type PdfBookmark } from "@/lib/pdf/bookmarks";
import { getErrorMessage, isPdfLoadError } from "@/lib/pdf/loadPdf";
import type { PdfResult } from "@/lib/pdf/types";
import { downloadBlob, formatBytes, getBaseName } from "@/lib/utils";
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

const tool = getToolBySlug("add-pdf-bookmarks")!;

export default function ToolClient() {
  const [files, setFiles] = useState<File[]>([]);
  const [bookmarks, setBookmarks] = useState<PdfBookmark[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [title, setTitle] = useState("");
  const [page, setPage] = useState(1);
  const [parentId, setParentId] = useState("");
  const [loadingOutline, setLoadingOutline] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [result, setResult] = useState<PdfResult | null>(null);
  const proc = useToolProcess();

  const file = files[0] ?? null;
  const busy = loadingOutline || proc.status === "processing";
  const done = proc.status === "success" && result !== null;

  async function updateFiles(next: File[]) {
    setFiles(next);
    setBookmarks([]);
    setPageCount(0);
    setLoadError(null);
    setWarnings([]);
    setResult(null);
    proc.reset();
    const nextFile = next[0];
    if (!nextFile) return;
    setLoadingOutline(true);
    try {
      const read = await readPdfBookmarks(nextFile);
      setBookmarks(read.bookmarks);
      setPageCount(read.pageCount);
      setWarnings(read.warnings);
      setPage(1);
    } catch (error) {
      handleLoadError(error);
    } finally {
      setLoadingOutline(false);
    }
  }

  function handleLoadError(error: unknown) {
    if (isPdfLoadError(error)) {
      if (error.code === "password-required" || error.code === "incorrect-password" || error.code === "encrypted") {
        setLoadError("This PDF is password-protected. Remove its password before editing bookmarks.");
        return;
      }
      if (error.code === "corrupted" || error.code === "not-a-pdf") {
        setLoadError("This file is corrupted or not a valid PDF.");
        return;
      }
    }
    setLoadError(getErrorMessage(error, "Could not read this PDF."));
  }

  function addBookmark() {
    const cleanTitle = title.trim();
    if (!cleanTitle || page < 1 || page > pageCount) return;
    setBookmarks((current) => [
      ...current,
      {
        id: `bookmark-new-${crypto.randomUUID()}`,
        title: cleanTitle,
        page,
        parentId: parentId || undefined,
      },
    ]);
    setTitle("");
    setParentId("");
  }

  function updateBookmark(id: string, patch: Partial<Pick<PdfBookmark, "title" | "page" | "parentId">>) {
    setBookmarks((current) =>
      current.map((bookmark) => (bookmark.id === id ? { ...bookmark, ...patch } : bookmark)),
    );
  }

  function deleteBookmark(id: string) {
    const deleted = bookmarks.find((bookmark) => bookmark.id === id);
    setBookmarks((current) =>
      current
        .filter((bookmark) => bookmark.id !== id)
        .map((bookmark) =>
          bookmark.parentId === id ? { ...bookmark, parentId: deleted?.parentId } : bookmark,
        ),
    );
  }

  async function handleSave() {
    if (!file || loadError) return;
    const output = await proc.run((signal) =>
      writePdfBookmarks(file, bookmarks, {
        signal,
        onProgress: (progress, message) => proc.setProgress(progress, message),
      }),
    );
    if (output) setResult(output);
  }

  function reset() {
    proc.reset();
    setFiles([]);
    setBookmarks([]);
    setPageCount(0);
    setLoadError(null);
    setWarnings([]);
    setResult(null);
  }

  return (
    <ToolShell
      tool={tool}
      content={
        <ToolContent
          name="Add PDF Bookmarks"
          intro="Create a navigation outline that PDF readers show in their bookmarks panel. Existing resolvable bookmarks are loaded into the editor and written back with pdf-lib."
          steps={[
            "Upload an unencrypted PDF. Existing bookmarks are read automatically.",
            "Add a title and 1-based destination page. Optionally choose a parent for one-level or nested hierarchy.",
            "Edit titles, pages or parents directly in the list, and delete entries you no longer need.",
            "Save and download a new PDF with the rebuilt outline.",
          ]}
          tips={[
            "Use short, descriptive bookmark titles such as chapter or section names.",
            "Deleting a parent promotes its children to the deleted bookmark's parent.",
            "Unsupported named or external destinations are skipped and reported before saving.",
          ]}
          faqs={[
            {
              question: "Are existing bookmarks preserved?",
              answer:
                "Resolvable internal page bookmarks are loaded and preserved in the editable list. External URLs, actions and destinations PDF.js cannot resolve are skipped with a warning.",
            },
            {
              question: "Can I create nested bookmarks?",
              answer: "Yes. Choose any other bookmark as the parent. Cycles are prevented by the editor and validated on save.",
            },
            {
              question: "Can I edit a password-protected PDF?",
              answer: "No. pdf-lib cannot decrypt protected PDFs. Remove the password in a trusted PDF reader first.",
            },
            {
              question: "Are bookmark page numbers zero-based?",
              answer: "No. Enter the page number as it appears in the document, starting with page 1.",
            },
          ]}
        />
      }
    >
      <div className="space-y-6">
        {!done && <FileUploader tool={tool} value={files} onChange={updateFiles} disabled={busy} />}

        {loadingOutline && <Alert variant="info" title="Reading bookmarks">Inspecting the PDF outline…</Alert>}
        {loadError && <Alert variant="warning" title="Could not open this PDF">{loadError}</Alert>}
        {warnings.length > 0 && (
          <Alert variant="warning" title="Some bookmarks could not be imported">
            <ul className="list-inside list-disc">
              {warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </Alert>
        )}

        {!done && file && pageCount > 0 && !loadError && (
          <>
            <PdfPreview file={file} maxPages={8} thumbnailWidth={115} onError={handleLoadError} />

            <div className="rounded-2xl border border-border bg-surface/60 p-4">
              <h2 className="mb-4 font-bold text-navy">Add bookmark</h2>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <Input
                  label="Title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Chapter 1"
                  maxLength={200}
                  disabled={busy}
                />
                <Input
                  label="Page"
                  type="number"
                  min={1}
                  max={pageCount}
                  value={page}
                  onChange={(event) => setPage(Number(event.target.value))}
                  disabled={busy}
                />
                <Select
                  label="Parent (optional)"
                  value={parentId}
                  onChange={(event) => setParentId(event.target.value)}
                  disabled={busy}
                  wrapperClassName="sm:col-span-2"
                >
                  <option value="">Top level</option>
                  {bookmarks.map((bookmark) => (
                    <option key={bookmark.id} value={bookmark.id}>{bookmark.title}</option>
                  ))}
                </Select>
              </div>
              <Button
                className="mt-4"
                variant="outline"
                onClick={addBookmark}
                disabled={!title.trim() || page < 1 || page > pageCount || busy}
                leftIcon={<BookmarkPlus className="size-4" aria-hidden="true" />}
              >
                Add bookmark
              </Button>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold text-navy">Bookmarks</h2>
                <span className="text-sm text-muted">{bookmarks.length} total</span>
              </div>
              {bookmarks.length === 0 ? (
                <Alert variant="info" title="No bookmarks yet">Add the first bookmark above.</Alert>
              ) : (
                <div className="space-y-3">
                  {bookmarks.map((bookmark) => {
                    const descendants = new Set<string>();
                    let changed = true;
                    while (changed) {
                      changed = false;
                      for (const candidate of bookmarks) {
                        if (
                          candidate.parentId === bookmark.id ||
                          (candidate.parentId && descendants.has(candidate.parentId))
                        ) {
                          if (!descendants.has(candidate.id)) {
                            descendants.add(candidate.id);
                            changed = true;
                          }
                        }
                      }
                    }
                    return (
                      <div
                        key={bookmark.id}
                        className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-[minmax(0,1fr)_7rem_minmax(10rem,0.8fr)_auto]"
                      >
                        <Input
                          label="Title"
                          value={bookmark.title}
                          onChange={(event) => updateBookmark(bookmark.id, { title: event.target.value })}
                          disabled={busy}
                        />
                        <Input
                          label="Page"
                          type="number"
                          min={1}
                          max={pageCount}
                          value={bookmark.page}
                          onChange={(event) => updateBookmark(bookmark.id, { page: Number(event.target.value) })}
                          disabled={busy}
                        />
                        <Select
                          label="Parent"
                          value={bookmark.parentId ?? ""}
                          onChange={(event) =>
                            updateBookmark(bookmark.id, { parentId: event.target.value || undefined })
                          }
                          disabled={busy}
                        >
                          <option value="">Top level</option>
                          {bookmarks
                            .filter((candidate) => candidate.id !== bookmark.id && !descendants.has(candidate.id))
                            .map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>{candidate.title}</option>
                            ))}
                        </Select>
                        <Button
                          variant="ghost"
                          className="self-end text-error"
                          onClick={() => deleteBookmark(bookmark.id)}
                          disabled={busy}
                          aria-label={`Delete ${bookmark.title}`}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        <ProcessStatus
          status={proc.status}
          progress={proc.progress}
          message={proc.message}
          errorMessage={proc.error}
          onDismissError={proc.reset}
          successTitle="Bookmarks saved!"
          successMessage={result && `${bookmarks.length} bookmarks · ${formatBytes(result.blob.size)}`}
          actions={result && (
            <ResultButtons
              onDownload={() =>
                downloadBlob(result.blob, `${file ? getBaseName(file.name) : "document"}-bookmarked.pdf`)
              }
              downloadLabel="Download bookmarked PDF"
              onReset={reset}
              resetLabel="Edit another PDF"
            />
          )}
        />

        {done && result && <PdfPreview file={result.blob} maxPages={12} thumbnailWidth={120} />}

        {!done && file && pageCount > 0 && !loadError && (
          <div className="flex flex-wrap gap-3">
            <Button
              size="lg"
              onClick={handleSave}
              loading={proc.status === "processing"}
              disabled={busy || bookmarks.some((bookmark) => !bookmark.title.trim() || bookmark.page < 1 || bookmark.page > pageCount)}
              leftIcon={<Save className="size-5" aria-hidden="true" />}
            >
              Save bookmarks
            </Button>
            {proc.status === "processing" && <Button variant="outline" size="lg" onClick={proc.abort}>Cancel</Button>}
          </div>
        )}
      </div>
    </ToolShell>
  );
}

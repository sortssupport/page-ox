"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDropzone, type Accept, type FileRejection } from "react-dropzone";
import { ArrowDown, ArrowUp, File as FileIcon, FileImage, FileText, Plus, Trash2, UploadCloud, X } from "lucide-react";
import type { ToolAccept, ToolDefinition } from "@/lib/tools";
import { takeTransferFiles } from "@/lib/transfer";
import { cn, formatBytes, validateFile } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

export interface FileUploaderProps {
  /** Convenience: derive accept / limits / transfer key from a tool definition. */
  tool?: ToolDefinition;
  accept?: ToolAccept;
  /** Maximum number of files. 1 = single-file mode (a new selection replaces the old one). */
  maxFiles?: number;
  maxFileSizeMB?: number;
  /** Controlled list of selected files. */
  value: File[];
  onChange: (files: File[]) => void;
  /** Called with human-readable errors for rejected files. */
  onReject?: (messages: string[]) => void;
  disabled?: boolean;
  /** Show up/down buttons to reorder files (merge, images to PDF). */
  reorderable?: boolean;
  /** Hide the built-in file list (when the parent renders its own). */
  hideFileList?: boolean;
  title?: string;
  description?: string;
  /** Pick up files handed over from the homepage (see `@/lib/transfer`). Defaults to tool.slug. */
  transferKey?: string;
  className?: string;
}

const fileKey = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

function buildAccept(accept: ToolAccept | undefined): Accept | undefined {
  if (!accept) return undefined;
  const map: Record<string, string[]> = {};
  for (const mime of accept.mimeTypes) map[mime] = accept.extensions;
  return map;
}

function describeAccept(accept: ToolAccept | undefined): string {
  if (!accept) return "any file";
  return accept.extensions.map((e) => e.replace(".", "").toUpperCase()).join(", ");
}

function FileTypeIcon({ file }: { file: File }) {
  const cls = "size-5";
  if (file.type.startsWith("image/")) return <FileImage className={cls} aria-hidden="true" />;
  if (file.type === "application/pdf" || /\.(pdf|docx?)$/i.test(file.name)) {
    return <FileText className={cls} aria-hidden="true" />;
  }
  return <FileIcon className={cls} aria-hidden="true" />;
}

export function FileUploader({
  tool,
  accept: acceptProp,
  maxFiles: maxFilesProp,
  maxFileSizeMB: maxSizeProp,
  value,
  onChange,
  onReject,
  disabled,
  reorderable,
  hideFileList,
  title,
  description,
  transferKey,
  className,
}: FileUploaderProps) {
  const accept = acceptProp ?? tool?.accepts;
  const maxFiles = maxFilesProp ?? tool?.maxFiles ?? 1;
  const maxFileSizeMB = maxSizeProp ?? tool?.maxFileSizeMB ?? 50;
  const multiple = maxFiles > 1;
  const resolvedTransferKey = transferKey ?? tool?.slug;

  const [errors, setErrors] = useState<string[]>([]);

  const acceptList = useMemo(() => [...(accept?.mimeTypes ?? []), ...(accept?.extensions ?? [])], [accept]);

  /** Merge newly accepted files into the current selection, enforcing limits. */
  const addFiles = useCallback(
    (incoming: File[], rejectedMessages: string[] = []) => {
      const messages = [...rejectedMessages];
      const valid: File[] = [];
      for (const file of incoming) {
        const result = validateFile(file, { accept: acceptList, maxSizeMB: maxFileSizeMB });
        if (result.valid) valid.push(file);
        else if (result.error) messages.push(result.error);
      }

      if (valid.length > 0) {
        if (!multiple) {
          onChange([valid[0]]);
          if (valid.length > 1) messages.push("This tool works with one file at a time, so only the first file was used.");
        } else {
          const existing = value;
          const seen = new Set(existing.map(fileKey));
          const next = [...existing];
          let skippedDuplicates = 0;
          let overflow = 0;
          for (const file of valid) {
            if (seen.has(fileKey(file))) {
              skippedDuplicates++;
              continue;
            }
            if (next.length >= maxFiles) {
              overflow++;
              continue;
            }
            seen.add(fileKey(file));
            next.push(file);
          }
          if (overflow > 0) messages.push(`You can add up to ${maxFiles} files. ${overflow} extra file(s) were skipped.`);
          if (skippedDuplicates > 0) messages.push(`${skippedDuplicates} duplicate file(s) were skipped.`);
          onChange(next);
        }
      }

      setErrors(messages);
      if (messages.length > 0) onReject?.(messages);
    },
    [acceptList, maxFileSizeMB, maxFiles, multiple, value, onChange, onReject],
  );

  const onDrop = useCallback(
    (accepted: File[], rejections: FileRejection[]) => {
      const rejectedMessages = rejections.map((r) => {
        const check = validateFile(r.file, { accept: acceptList, maxSizeMB: maxFileSizeMB });
        return check.error ?? r.errors[0]?.message ?? `"${r.file.name}" could not be added.`;
      });
      addFiles(accepted, Array.from(new Set(rejectedMessages)));
    },
    [acceptList, addFiles, maxFileSizeMB],
  );

  // Pick up files forwarded from the homepage hero (in-memory transfer).
  useEffect(() => {
    if (!resolvedTransferKey) return;
    const files = takeTransferFiles(resolvedTransferKey);
    if (files.length === 0) return;
    // Deferred so the parent state update does not happen synchronously inside the effect.
    void Promise.resolve().then(() => addFiles(multiple ? files : files.slice(0, 1)));
    // Intentionally only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { getRootProps, getInputProps, isDragActive, isDragReject, open } = useDropzone({
    onDrop,
    accept: buildAccept(accept),
    multiple,
    disabled,
    noClick: true,
    noKeyboard: true,
    getErrorMessage: (error, file) => validateFile(file, { accept: acceptList, maxSizeMB: maxFileSizeMB }).error ?? error.message,
  });

  const hasFiles = value.length > 0;
  const showDropzone = multiple || !hasFiles;
  const compact = hasFiles;

  const removeAt = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    setErrors([]);
  };
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const heading = title ?? (multiple ? "Drag and drop your files here" : "Drag and drop your file here");
  const sub =
    description ??
    `${describeAccept(accept)} · up to ${maxFileSizeMB} MB${multiple ? ` each · up to ${maxFiles} files` : ""}`;

  return (
    <div className={cn("space-y-4", className)}>
      {showDropzone && (
        <div
          {...getRootProps({
            onClick: () => !disabled && open(),
            onKeyDown: (e) => {
              if ((e.key === "Enter" || e.key === " ") && !disabled) {
                e.preventDefault();
                open();
              }
            },
            role: "button",
            tabIndex: disabled ? -1 : 0,
            "aria-label": `${heading}. Press Enter to browse files.`,
            "aria-disabled": disabled || undefined,
          })}
          className={cn(
            "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center",
            "transition-all duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue",
            compact ? "gap-2 px-4 py-6" : "gap-4 px-4 py-12 sm:py-16",
            isDragReject
              ? "border-error bg-error-soft"
              : isDragActive
                ? "scale-[1.01] border-blue bg-blue-soft"
                : "border-border-strong bg-surface hover:border-blue hover:bg-blue-soft/60",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <input {...getInputProps()} aria-label="Choose files" />
          {!compact && (
            <span className="flex size-16 items-center justify-center rounded-2xl bg-white text-blue shadow-soft transition-transform duration-200 group-hover:-translate-y-0.5">
              <UploadCloud className="size-8" aria-hidden="true" />
            </span>
          )}
          <div>
            <p className={cn("font-semibold text-navy", compact ? "text-sm" : "text-lg")}>
              {isDragActive ? (isDragReject ? "This file type is not supported" : "Drop to add") : compact ? "Add more files" : heading}
            </p>
            {!compact && <p className="mt-1 text-sm text-muted">{sub}</p>}
          </div>
          <Button
            variant={compact ? "outline" : "primary"}
            size={compact ? "sm" : "lg"}
            disabled={disabled}
            leftIcon={compact ? <Plus className="size-4" aria-hidden="true" /> : undefined}
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              open();
            }}
          >
            {compact ? "Browse files" : multiple ? "Select files" : "Select file"}
          </Button>
        </div>
      )}

      {errors.length > 0 && (
        <Alert variant="error" title={errors.length > 1 ? "Some files could not be added" : "File could not be added"} onDismiss={() => setErrors([])}>
          <ul className="list-inside list-disc space-y-0.5">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}

      {hasFiles && !hideFileList && (
        <ul aria-label="Selected files" className="space-y-2">
          {value.map((file, index) => (
            <li
              key={`${fileKey(file)}-${index}`}
              className="flex items-center gap-3 rounded-xl border border-border bg-white p-3 shadow-soft animate-fade-in"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-soft text-blue">
                <FileTypeIcon file={file} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-navy" title={file.name}>
                  {file.name}
                </p>
                <p className="text-xs text-muted">{formatBytes(file.size)}</p>
              </div>
              {reorderable && value.length > 1 && (
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={disabled || index === 0}
                    aria-label={`Move ${file.name} up`}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-strong hover:text-navy disabled:opacity-30"
                  >
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={disabled || index === value.length - 1}
                    aria-label={`Move ${file.name} down`}
                    className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-strong hover:text-navy disabled:opacity-30"
                  >
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeAt(index)}
                disabled={disabled}
                aria-label={`Remove ${file.name}`}
                className="rounded-lg p-2 text-muted transition-colors hover:bg-error-soft hover:text-error disabled:opacity-40"
              >
                {multiple ? <Trash2 className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

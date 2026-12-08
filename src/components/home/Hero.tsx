"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDropzone, type Accept } from "react-dropzone";
import {
  ArrowRight,
  FileArchive,
  FileImage,
  FileText,
  FileType,
  FolderOpen,
  RefreshCw,
  UploadCloud,
  X,
} from "lucide-react";
import { ALL_TOOLS, getPopularTools, getToolBySlug, type ToolDefinition } from "@/lib/tools";
import { useEnabledToolIds } from "@/lib/enabledTools";
import { suggestToolsForFiles } from "@/lib/toolSearch";
import { setTransferFiles } from "@/lib/transfer";
import { cn, formatBytes } from "@/lib/utils";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { ToolSearch } from "@/components/tools/ToolSearch";

/** Everything any tool can open - the hero accepts the union so it can route to the right tool. */
const HERO_ACCEPT: Accept = (() => {
  const map: Record<string, string[]> = {};
  for (const tool of ALL_TOOLS) {
    for (const mime of tool.accepts.mimeTypes) {
      map[mime] = Array.from(new Set([...(map[mime] ?? []), ...tool.accepts.extensions]));
    }
  }
  return map;
})();

const SHORTCUT_SLUGS = ["merge-pdf", "split-pdf"] as const;

function shortcutTools(): ToolDefinition[] {
  const first = SHORTCUT_SLUGS.map((slug) => getToolBySlug(slug)).filter((t): t is ToolDefinition => !!t);
  const rest = getPopularTools().filter((t) => !first.some((f) => f.id === t.id));
  return [...first, ...rest].slice(0, 7);
}

interface HeroProps {
  title?: string;
  subtitle?: string;
}

export function Hero({
  title = "All Your PDF Tools in One Place",
  subtitle = "Merge, split, compress, convert and edit PDF files online. Fast, simple and secure.",
}: HeroProps) {
  const enabledToolIds = useEnabledToolIds();
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);

  const suggestions = useMemo(
    () => suggestToolsForFiles(files).filter((t) => enabledToolIds.has(t.id)).slice(0, 8),
    [files, enabledToolIds],
  );
  const shortcuts = useMemo(() => shortcutTools().filter((t) => enabledToolIds.has(t.id)), [enabledToolIds]);

  const { getRootProps, getInputProps, isDragActive, isDragReject, open } = useDropzone({
    accept: HERO_ACCEPT,
    multiple: true,
    noClick: true,
    noKeyboard: true,
    onDrop: (accepted, rejected) => {
      if (accepted.length === 0 && rejected.length === 0) return;
      if (accepted.length === 0) {
        setFiles([]);
        setError(
          `We couldn't open ${rejected.length === 1 ? `"${rejected[0].file.name}"` : "those files"}. ` +
            "Page Xo works with PDF, Word (.docx) and image (JPG, PNG, WebP) files.",
        );
        return;
      }
      setFiles(accepted);
      setError(
        rejected.length > 0
          ? `${rejected.length} unsupported file${rejected.length > 1 ? "s were" : " was"} skipped.`
          : null,
      );
    },
  });

  function chooseTool(tool: ToolDefinition) {
    setTransferFiles(tool.slug, files);
    router.push(tool.href);
  }

  const hasFiles = files.length > 0;
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <section aria-labelledby="hero-heading" className="hero-atmosphere relative isolate overflow-hidden border-b border-border">
      {/* Decorative floating tool images — desktop/tablet only */}
      <div className="pointer-events-none absolute inset-0 z-[1] hidden md:block" aria-hidden="true">
        <span className="hero-floater hero-floater-a left-[6%] top-[18%]">
          <FileText className="size-7 text-red-500" />
        </span>
        <span className="hero-floater hero-floater-b left-[10%] top-[52%]">
          <FileType className="size-7 text-blue" />
        </span>
        <span className="hero-floater hero-floater-c left-[4%] bottom-[16%]">
          <FileImage className="size-7 text-sky-500" />
        </span>
        <span className="hero-floater hero-floater-d right-[7%] top-[20%]">
          <RefreshCw className="size-7 text-violet-500" />
        </span>
        <span className="hero-floater hero-floater-e right-[11%] top-[48%]">
          <FileArchive className="size-7 text-amber-500" />
        </span>
        <span className="hero-floater hero-floater-f right-[5%] bottom-[18%]">
          <UploadCloud className="size-7 text-cyan-600" />
        </span>
      </div>

      <div className="container-page relative z-10 py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h1
            id="hero-heading"
            className="text-4xl font-extrabold tracking-tight text-navy animate-slide-up sm:text-5xl lg:text-6xl"
          >
            {title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted animate-slide-up animate-delay-1">
            {subtitle}
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-3xl animate-slide-up animate-delay-2">
          {!hasFiles ? (
            <div
              {...getRootProps({
                onClick: open,
                onKeyDown: (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    open();
                  }
                },
                role: "button",
                tabIndex: 0,
                "aria-label": "Drop a file to get started. Press Enter to browse files.",
              })}
              className={cn(
                "group flex cursor-pointer flex-col items-center gap-4 rounded-3xl border-2 border-dashed bg-white px-6 py-10 text-center shadow-lift sm:py-12",
                "transition-all duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue",
                isDragReject
                  ? "border-error bg-error-soft"
                  : isDragActive
                    ? "scale-[1.01] border-blue bg-blue-soft"
                    : "border-border-strong hover:border-blue",
              )}
            >
              <input {...getInputProps()} aria-label="Choose files" />
              <span className="flex size-16 items-center justify-center rounded-2xl bg-blue-soft text-blue transition-transform duration-200 group-hover:-translate-y-0.5">
                <UploadCloud className="size-8" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xl font-bold text-navy">Drop a file to get started</p>
                <p className="mt-1 text-sm text-muted">PDF, Word (.docx) or images - then pick the tool you need</p>
              </div>
              <Button
                size="lg"
                tabIndex={-1}
                leftIcon={<FolderOpen className="size-5" aria-hidden="true" />}
                onClick={(e) => {
                  e.stopPropagation();
                  open();
                }}
              >
                Browse Files
              </Button>
            </div>
          ) : (
            <div className="rounded-3xl border border-border bg-white p-6 shadow-lift animate-slide-up sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 text-left">
                  <h2 className="text-xl font-bold text-navy">Choose a tool</h2>
                  <p className="mt-1 text-sm text-muted">
                    {files.length === 1 ? "What would you like to do with this file?" : `What would you like to do with these ${files.length} files?`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFiles([]);
                    setError(null);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-muted transition-colors hover:bg-surface-strong hover:text-navy"
                >
                  <X className="size-4" aria-hidden="true" />
                  Start over
                </button>
              </div>

              <ul aria-label="Selected files" className="mt-5 max-h-36 space-y-2 overflow-y-auto text-left">
                {files.map((file) => (
                  <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5">
                    <FileText className="size-5 shrink-0 text-blue" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy" title={file.name}>
                      {file.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted">{formatBytes(file.size)}</span>
                  </li>
                ))}
              </ul>
              {files.length > 1 && <p className="mt-2 text-left text-xs text-muted">Total: {formatBytes(totalSize)}</p>}

              {suggestions.length > 0 ? (
                <ul className="mt-5 grid gap-3 text-left sm:grid-cols-2">
                  {suggestions.map((tool) => (
                    <li key={tool.id}>
                      <button
                        type="button"
                        onClick={() => chooseTool(tool)}
                        className="group flex w-full items-center gap-3 rounded-xl border border-border bg-white p-3.5 text-left transition-all duration-200 hover:border-blue/50 hover:bg-blue-soft hover:shadow-soft"
                      >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-soft text-blue transition-colors group-hover:bg-blue group-hover:text-white">
                          <ToolIcon name={tool.icon} className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-navy">{tool.name}</span>
                          <span className="block truncate text-xs text-muted">{tool.shortDescription}</span>
                        </span>
                        <ArrowRight className="size-4 shrink-0 text-muted transition-all group-hover:translate-x-0.5 group-hover:text-blue" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Alert variant="warning" title="No single tool fits all of these files" className="mt-5 text-left">
                  Try selecting files of one type, or{" "}
                  <Link href="/tools" className="font-semibold text-blue underline">
                    browse all tools
                  </Link>
                  .
                </Alert>
              )}
            </div>
          )}

          {error && (
            <Alert variant="warning" className="mt-4 text-left" onDismiss={() => setError(null)}>
              {error}
            </Alert>
          )}
        </div>

        <div className="mx-auto mt-8 max-w-xl animate-slide-up animate-delay-3">
          <ToolSearch placeholder="Search PDF tools - merge, compress, Word to PDF..." />
        </div>

        <nav aria-label="Popular tool shortcuts" className="mx-auto mt-6 max-w-3xl animate-slide-up animate-delay-3">
          <ul className="flex flex-wrap items-center justify-center gap-2.5">
            {shortcuts.map((tool) => (
              <li key={tool.id}>
                <Link
                  href={tool.href}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-semibold text-navy-soft shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-blue/50 hover:text-blue-dark"
                >
                  <ToolIcon name={tool.icon} className="size-4 text-blue" />
                  {tool.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}

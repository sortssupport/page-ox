"use client";

import type { PageSelectionControls } from "@/hooks/usePageSelection";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PdfPreview } from "./PdfPreview";

interface PageSelectionPanelProps {
  file: File | Blob;
  selection: PageSelectionControls;
  /** Label for the range input. */
  label?: string;
  hint?: string;
  disabled?: boolean;
  onPreviewError?: (error: unknown) => void;
  password?: string;
  /** Hide the "All" shortcut (e.g. for delete, where selecting every page is invalid). */
  hideSelectAll?: boolean;
  /** Show only the thumbnails (no range input, no selection). */
  previewOnly?: boolean;
}

/** Typed page ranges + clickable thumbnails, kept in sync through usePageSelection. */
export function PageSelectionPanel({
  file,
  selection,
  label = "Pages",
  hint = "Use commas and dashes, for example 1-3, 5, 8-10. Or click the thumbnails.",
  disabled,
  onPreviewError,
  password,
  hideSelectAll,
  previewOnly,
}: PageSelectionPanelProps) {
  const { text, setText, pageCount, setPageCount, selected, error } = selection;
  const controlsDisabled = disabled || !pageCount;

  return (
    <div className="space-y-4">
      {!previewOnly && (
        <>
          <Input
            label={label}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. 1-3, 5, 8-10"
            hint={hint}
            error={error ?? undefined}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
          />
          <div className="flex flex-wrap items-center gap-2">
            {!hideSelectAll && (
              <Button size="sm" variant="outline" onClick={selection.selectAll} disabled={controlsDisabled}>
                All
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={selection.selectOdd} disabled={controlsDisabled}>
              Odd
            </Button>
            <Button size="sm" variant="outline" onClick={selection.selectEven} disabled={controlsDisabled}>
              Even
            </Button>
            <Button size="sm" variant="outline" onClick={selection.invert} disabled={controlsDisabled}>
              Invert
            </Button>
            <Button size="sm" variant="ghost" onClick={selection.clear} disabled={disabled || selected.length === 0}>
              Deselect all
            </Button>
            <span className="ml-auto text-sm font-medium text-navy-soft" aria-live="polite">
              {selected.length} selected
            </span>
          </div>
        </>
      )}
      <PdfPreview
        file={file}
        password={password}
        selectedPages={previewOnly ? undefined : selected}
        onTogglePage={disabled || previewOnly ? undefined : selection.toggle}
        onPageCount={setPageCount}
        onError={onPreviewError}
        maxPages={300}
        thumbnailWidth={150}
      />
    </div>
  );
}

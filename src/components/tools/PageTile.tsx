import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageTileProps {
  /** 0-based source page index. */
  pageIndex: number;
  /** Thumbnail object URL, if it has been rendered yet. */
  url?: string;
  /** Extra clockwise rotation to preview (multiple of 90). */
  rotation?: number;
  /** Dim the tile and show a removed state. */
  deleted?: boolean;
  /** Highlight as part of a multi-selection. */
  selected?: boolean;
  /** Position badge in the output, e.g. 3. */
  position?: number;
  /** Row of action buttons rendered under the thumbnail. */
  actions?: ReactNode;
  className?: string;
}

/** Thumbnail card for one PDF page (used by the reorder and organize tools). */
export function PageTile({
  pageIndex,
  url,
  rotation = 0,
  deleted,
  selected,
  position,
  actions,
  className,
}: PageTileProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-white shadow-soft transition-opacity",
        deleted && "opacity-45",
        selected && "ring-2 ring-blue ring-offset-2 border-blue",
        className,
      )}
    >
      <div className="relative flex aspect-square items-center justify-center bg-surface p-2">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: URL thumbnails
          <img
            src={url}
            alt={`Page ${pageIndex + 1}${rotation ? `, rotated ${rotation} degrees` : ""}`}
            draggable={false}
            className="h-full w-full object-contain transition-transform duration-200"
            style={{ transform: `rotate(${rotation}deg)` }}
          />
        ) : (
          <div className="flex h-full w-3/4 animate-pulse items-center justify-center rounded-md bg-surface-strong text-sm font-semibold text-muted">
            {pageIndex + 1}
          </div>
        )}
        {position !== undefined && (
          <span className="absolute top-1.5 left-1.5 flex size-6 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
            {position}
          </span>
        )}
        {deleted && (
          <span className="absolute inset-x-2 bottom-2 rounded-md bg-error px-2 py-0.5 text-center text-xs font-semibold text-white">
            Will be removed
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-1 border-t border-border px-2 py-1.5">
        <span className="text-xs font-medium text-muted">Page {pageIndex + 1}</span>
        {actions && <div className="flex items-center">{actions}</div>}
      </div>
    </div>
  );
}

interface TileButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  tone?: "default" | "danger";
}

/** Small icon button used inside page tiles. */
export function TileButton({ label, onClick, disabled, children, tone = "default" }: TileButtonProps) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "rounded-md p-1.5 text-muted transition-colors disabled:pointer-events-none disabled:opacity-30",
        tone === "danger" ? "hover:bg-error-soft hover:text-error" : "hover:bg-surface-strong hover:text-navy",
      )}
    >
      {children}
    </button>
  );
}

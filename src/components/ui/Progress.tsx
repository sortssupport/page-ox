import { cn } from "@/lib/utils";

interface ProgressProps {
  /** 0-100. Omit for an indeterminate bar. */
  value?: number;
  label?: string;
  showValue?: boolean;
  tone?: "blue" | "success" | "error";
  className?: string;
}

const tones = { blue: "bg-blue", success: "bg-success", error: "bg-error" } as const;

export function Progress({ value, label = "Progress", showValue = true, tone = "blue", className }: ProgressProps) {
  const determinate = typeof value === "number" && Number.isFinite(value);
  const pct = determinate ? Math.min(100, Math.max(0, Math.round(value))) : undefined;

  return (
    <div className={cn("w-full", className)}>
      {(label || (showValue && determinate)) && (
        <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted">
          <span>{label}</span>
          {showValue && determinate && <span className="tabular-nums text-navy">{pct}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-2.5 w-full overflow-hidden rounded-full bg-surface-strong"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out",
            tones[tone],
            !determinate && "w-1/3 animate-pulse",
          )}
          style={determinate ? { width: `${pct}%` } : undefined}
        />
      </div>
    </div>
  );
}

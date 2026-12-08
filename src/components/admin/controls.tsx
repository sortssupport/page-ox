"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}

/** Accessible switch. `label` is used as the accessible name. */
export function Toggle({ checked, onChange, label, disabled, id }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-blue" : "bg-border-strong",
      )}
    >
      <span
        className={cn(
          "inline-block size-5 rounded-full bg-white shadow transition-transform duration-200",
          checked ? "translate-x-5.5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function TextArea({
  label,
  hint,
  className,
  ...rest
}: { label: string; hint?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = rest.id ?? `ta-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="w-full">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy">
        {label}
      </label>
      <textarea
        id={id}
        className={cn(
          "w-full rounded-xl border border-border-strong bg-white px-3.5 py-2.5 text-sm text-navy placeholder:text-muted/70",
          "transition-all focus:border-blue focus:ring-4 focus:ring-blue/15 focus:outline-none",
          className,
        )}
        {...rest}
      />
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  description,
  children,
  actions,
  className,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-border bg-white p-5 shadow-soft sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-extrabold text-navy">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Tracks the result of a save so forms can show success / failure without fake confirmations.
 * `run` executes the action, catching storage errors.
 */
export function useSaveStatus() {
  const [status, setStatus] = useState<{ kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string }>({
    kind: "idle",
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function run(action: () => void): boolean {
    if (timer.current) clearTimeout(timer.current);
    try {
      action();
      setStatus({ kind: "saved" });
      timer.current = setTimeout(() => setStatus({ kind: "idle" }), 3500);
      return true;
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Could not save settings." });
      return false;
    }
  }

  return { status, run, clear: () => setStatus({ kind: "idle" }) };
}

export function SaveBar({
  dirty,
  onSave,
  onReset,
  status,
  label = "Save changes",
}: {
  dirty: boolean;
  onSave: () => void;
  onReset?: () => void;
  status: ReturnType<typeof useSaveStatus>["status"];
  label?: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-2xl lg:border">
      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <Button onClick={onSave} disabled={!dirty}>
          {label}
        </Button>
        {onReset && (
          <Button variant="ghost" onClick={onReset} disabled={!dirty}>
            Discard changes
          </Button>
        )}
        {status.kind === "saved" && (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
            <Check className="size-4" aria-hidden="true" /> Saved to this browser
          </span>
        )}
        {status.kind === "idle" && dirty && <span className="text-sm text-warning">You have unsaved changes.</span>}
        {status.kind === "error" && <span className="text-sm font-semibold text-error">{status.message}</span>}
      </div>
    </div>
  );
}

export function LocalStorageNotice() {
  return (
    <Alert variant="info" title="Settings are stored in this browser" className="mb-6">
      Changes are saved to this browser&apos;s local storage and affect this browser only. Use Export in Settings to back
      them up or move them to another browser.
    </Alert>
  );
}

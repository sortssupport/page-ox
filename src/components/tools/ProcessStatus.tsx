import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Progress } from "@/components/ui/Progress";
import { cn } from "@/lib/utils";

export type ProcessState = "idle" | "processing" | "success" | "error";

interface ProcessStatusProps {
  status: ProcessState;
  /** 0-100 while processing; omit for an indeterminate bar. */
  progress?: number;
  /** Progress label such as "Compressing page 3 of 10". */
  message?: string;
  successTitle?: string;
  successMessage?: ReactNode;
  errorTitle?: string;
  errorMessage?: ReactNode;
  /** Extra content shown under the success message, e.g. download buttons. */
  actions?: ReactNode;
  onDismissError?: () => void;
  className?: string;
}

export function ProcessStatus({
  status,
  progress,
  message,
  successTitle = "Done! Your file is ready.",
  successMessage,
  errorTitle = "Something went wrong",
  errorMessage,
  actions,
  onDismissError,
  className,
}: ProcessStatusProps) {
  if (status === "idle") return null;

  if (status === "processing") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn("rounded-xl border border-border bg-surface p-4 animate-fade-in", className)}
      >
        <Progress value={progress} label={message ?? "Processing your file..."} />
        <p className="mt-2 text-xs text-muted">Processing happens in your browser. Please keep this tab open.</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <Alert variant="error" title={errorTitle} onDismiss={onDismissError} className={className}>
        {errorMessage ?? "Please check your file and try again."}
      </Alert>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("rounded-xl border border-success/25 bg-success-soft p-5 animate-slide-up", className)}
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-success" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-navy">{successTitle}</p>
          {successMessage && <div className="mt-1 text-sm text-navy-soft">{successMessage}</div>}
          {actions && <div className="mt-4 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </div>
    </div>
  );
}

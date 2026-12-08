import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "error";

const styles: Record<AlertVariant, { box: string; icon: string; Icon: typeof Info }> = {
  info: { box: "border-blue/25 bg-blue-soft text-navy", icon: "text-blue", Icon: Info },
  success: { box: "border-success/25 bg-success-soft text-navy", icon: "text-success", Icon: CheckCircle2 },
  warning: { box: "border-warning/30 bg-warning-soft text-navy", icon: "text-warning", Icon: AlertTriangle },
  error: { box: "border-error/25 bg-error-soft text-navy", icon: "text-error", Icon: XCircle },
};

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

export function Alert({ variant = "info", title, children, onDismiss, className }: AlertProps) {
  const { box, icon, Icon } = styles[variant];
  return (
    <div
      role={variant === "error" || variant === "warning" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-xl border p-4 text-sm animate-fade-in", box, className)}
    >
      <Icon className={cn("mt-0.5 size-5 shrink-0", icon)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn("leading-relaxed text-navy-soft", title && "mt-0.5")}>{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="-m-1 rounded-lg p-1 text-muted transition-colors hover:bg-white/60 hover:text-navy"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

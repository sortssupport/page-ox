import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/utils";

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: ReactNode;
  /** Hide the label visually but keep it for screen readers. */
  hideLabel?: boolean;
  ref?: Ref<HTMLInputElement>;
  wrapperClassName?: string;
}

export function Input({
  label,
  hint,
  error,
  leftIcon,
  hideLabel,
  className,
  wrapperClassName,
  id,
  ref,
  ...rest
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const descriptionId = error || hint ? `${inputId}-desc` : undefined;

  return (
    <div className={cn("w-full", wrapperClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className={cn("mb-1.5 block text-sm font-semibold text-navy", hideLabel && "sr-only")}
        >
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-muted"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={descriptionId}
          className={cn(
            "h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-navy placeholder:text-muted/70",
            "transition-all duration-200 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/15",
            "disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60",
            leftIcon && "pl-10",
            error ? "border-error focus:border-error focus:ring-error/15" : "border-border-strong",
            className,
          )}
          {...rest}
        />
      </div>
      {(error || hint) && (
        <p id={descriptionId} className={cn("mt-1.5 text-xs", error ? "text-error" : "text-muted")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  wrapperClassName?: string;
  children: ReactNode;
}

/** Styled native select that matches the Input component. */
export function Select({ label, hint, wrapperClassName, className, id, children, ...rest }: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className={cn("w-full", wrapperClassName)}>
      {label && (
        <label htmlFor={selectId} className="mb-1.5 block text-sm font-semibold text-navy">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={selectId}
          aria-describedby={hint ? `${selectId}-hint` : undefined}
          className={cn(
            "h-11 w-full appearance-none rounded-xl border border-border-strong bg-white pr-10 pl-3.5 text-sm text-navy",
            "transition-all duration-200 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/15",
            "disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-60",
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
      </div>
      {hint && (
        <p id={`${selectId}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

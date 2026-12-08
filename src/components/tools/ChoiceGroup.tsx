"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ChoiceOption<T extends string | number> {
  value: T;
  label: string;
  description?: ReactNode;
}

interface ChoiceGroupProps<T extends string | number> {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly ChoiceOption<T>[];
  disabled?: boolean;
  /** Tailwind grid column classes. Defaults to a responsive 1-3 column grid. */
  columnsClassName?: string;
  className?: string;
}

/** Accessible radio group rendered as selectable cards. */
export function ChoiceGroup<T extends string | number>({
  legend,
  value,
  onChange,
  options,
  disabled,
  columnsClassName = "sm:grid-cols-3",
  className,
}: ChoiceGroupProps<T>) {
  const name = useId();
  return (
    <fieldset className={cn("min-w-0", className)} disabled={disabled}>
      <legend className="mb-2 text-sm font-semibold text-navy">{legend}</legend>
      <div className={cn("grid gap-2.5", columnsClassName)}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={String(option.value)}
              className={cn(
                "relative flex cursor-pointer flex-col rounded-xl border p-3.5 text-left transition-all duration-200",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue",
                checked ? "border-blue bg-blue-soft ring-1 ring-blue" : "border-border-strong bg-white hover:border-blue/50",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name={name}
                value={String(option.value)}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span className="text-sm font-semibold text-navy">{option.label}</span>
              {option.description && <span className="mt-0.5 text-xs leading-relaxed text-muted">{option.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

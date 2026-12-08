import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  /** Lift and tint border on hover (use for clickable cards). */
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
  children?: ReactNode;
}

const paddings = { none: "", sm: "p-4", md: "p-5 sm:p-6", lg: "p-6 sm:p-8" } as const;

export function Card({ as: Tag = "div", interactive, padding = "md", className, children, ...rest }: CardProps) {
  return (
    <Tag
      className={cn(
        "rounded-2xl border border-border bg-white shadow-soft",
        paddings[padding],
        interactive &&
          "transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-blue/40 hover:shadow-lift",
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function CardTitle({ className, ...rest }: HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-base font-semibold text-navy", className)} {...rest} />;
}

export function CardDescription({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm leading-relaxed text-muted", className)} {...rest} />;
}

import type { ReactNode } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/layout/Breadcrumbs";
import { cn } from "@/lib/utils";

interface PageShellProps {
  title: string;
  intro?: string;
  breadcrumbs: readonly BreadcrumbItem[];
  /** Small label above the title. */
  eyebrow?: string;
  /** "prose" = narrow readable column, "wide" = full container. */
  width?: "prose" | "wide";
  /** Ad placements key from lib/ads/slots.ts; renders "<key>-top" and "<key>-bottom". */
  adPage?: string;
  children: ReactNode;
}

/** Shared header (breadcrumbs, title, intro) used by static content pages. */
export function PageShell({ title, intro, breadcrumbs, eyebrow, width = "prose", adPage, children }: PageShellProps) {
  return (
    <>
      <section className="border-b border-border bg-surface bg-grid-fade">
        <div className="container-page py-10 sm:py-14">
          <Breadcrumbs items={breadcrumbs} />
          {eyebrow && <p className="mt-6 text-sm font-bold tracking-wider text-blue uppercase">{eyebrow}</p>}
          <h1 className={cn("text-4xl font-extrabold text-navy sm:text-5xl", eyebrow ? "mt-2" : "mt-6")}>{title}</h1>
          {intro && <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">{intro}</p>}
        </div>
      </section>
      <div className={cn("container-page py-10 sm:py-14", width === "prose" && "max-w-4xl")}>
        {adPage && <AdSlot id={`${adPage}-top`} className="mb-10" />}
        {children}
        {adPage && <AdSlot id={`${adPage}-bottom`} className="mt-12" />}
      </div>
    </>
  );
}

/** Styled long-form legal / info text. */
export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "space-y-4 text-base leading-8 text-navy-soft",
        "[&_h2]:mt-10 [&_h2]:mb-2 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:text-navy",
        "[&_h3]:mt-6 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-navy",
        "[&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ul]:marker:text-blue",
        "[&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_ol]:marker:text-blue",
        "[&_a]:font-semibold [&_a]:text-blue [&_a]:underline-offset-2 hover:[&_a]:underline",
        "[&_strong]:font-semibold [&_strong]:text-navy",
        className,
      )}
    >
      {children}
    </div>
  );
}

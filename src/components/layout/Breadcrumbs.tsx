import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { JsonLd, breadcrumbJsonLd } from "@/components/seo/JsonLd";

export interface BreadcrumbItem {
  label: string;
  /** Omit for the current page. */
  href?: string;
}

interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[];
  /** Prepend a "Home" crumb. Default true. */
  includeHome?: boolean;
  className?: string;
}

export function Breadcrumbs({ items, includeHome = true, className }: BreadcrumbsProps) {
  const all: BreadcrumbItem[] = includeHome ? [{ label: "Home", href: "/" }, ...items] : [...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className={cn("text-sm", className)}>
        <ol className="flex flex-wrap items-center gap-1.5 text-muted">
          {all.map((item, index) => {
            const isLast = index === all.length - 1;
            return (
              <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
                {index > 0 && <ChevronRight className="size-3.5 text-border-strong" aria-hidden="true" />}
                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 rounded transition-colors hover:text-blue"
                  >
                    {index === 0 && includeHome && <Home className="size-3.5" aria-hidden="true" />}
                    {item.label}
                  </Link>
                ) : (
                  <span aria-current={isLast ? "page" : undefined} className={cn(isLast && "font-medium text-navy")}>
                    {item.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(all)} />
    </>
  );
}

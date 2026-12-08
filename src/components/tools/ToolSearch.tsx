"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, SearchX } from "lucide-react";
import { useEnabledToolIds } from "@/lib/enabledTools";
import { searchTools } from "@/lib/toolSearch";
import { cn } from "@/lib/utils";
import { ToolIcon } from "./ToolIcon";

interface ToolSearchProps {
  placeholder?: string;
  autoFocus?: boolean;
  /** Called after the user navigates to a result (e.g. close a menu). */
  onNavigate?: () => void;
  className?: string;
  inputClassName?: string;
  /** Maximum results shown in the popover. */
  maxResults?: number;
}

/** Search box that filters the enabled tools and shows an accessible results list. */
export function ToolSearch({
  placeholder = "Search PDF tools",
  autoFocus,
  onNavigate,
  className,
  inputClassName,
  maxResults = 6,
}: ToolSearchProps) {
  const router = useRouter();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const enabledToolIds = useEnabledToolIds();
  const results = useMemo(
    () => searchTools(query).filter((tool) => enabledToolIds.has(tool.id)).slice(0, maxResults),
    [query, maxResults, enabledToolIds],
  );
  const showList = open && query.trim().length > 0;
  const activeIndex = Math.min(active, Math.max(results.length - 1, 0));

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    onNavigate?.();
    router.push(href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = results[activeIndex];
      if (target) go(target.href);
      else if (query.trim()) go("/tools");
    }
  }

  return (
    <div ref={rootRef} className={cn("relative w-full", className)}>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor={`${listId}-input`} className="sr-only">
          Search PDF tools
        </label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id={`${listId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[activeIndex] ? `${listId}-${results[activeIndex].id}` : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className={cn(
            "h-12 w-full rounded-xl border border-border-strong bg-white pr-4 pl-10 text-sm text-navy shadow-soft",
            "placeholder:text-muted/70 transition-all duration-200",
            "focus:border-blue focus:ring-4 focus:ring-blue/15 focus:outline-none",
            inputClassName,
          )}
        />
      </form>

      {showList && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-white shadow-lift animate-slide-down">
          {results.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Matching PDF tools" className="max-h-80 overflow-y-auto p-1.5">
              {results.map((tool, i) => (
                <li
                  key={tool.id}
                  id={`${listId}-${tool.id}`}
                  role="option"
                  aria-selected={i === activeIndex}
                >
                  <Link
                    href={tool.href}
                    onClick={() => {
                      setOpen(false);
                      setQuery("");
                      onNavigate?.();
                    }}
                    onMouseEnter={() => setActive(i)}
                    tabIndex={-1}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors",
                      i === activeIndex ? "bg-blue-soft" : "hover:bg-surface",
                    )}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-soft text-blue">
                      <ToolIcon name={tool.icon} className="size-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-navy">{tool.name}</span>
                      <span className="block truncate text-xs text-muted">{tool.shortDescription}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div id={listId} className="flex flex-col items-center gap-1 px-4 py-6 text-center">
              <SearchX className="size-6 text-muted" aria-hidden="true" />
              <p className="text-sm font-semibold text-navy">No tools match &quot;{query.trim()}&quot;</p>
              <Link
                href="/tools"
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                  onNavigate?.();
                }}
                className="text-sm font-semibold text-blue hover:underline">
                Browse all {enabledToolIds.size} tools
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

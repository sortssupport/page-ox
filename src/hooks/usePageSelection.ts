"use client";

import { useCallback, useMemo, useState } from "react";
import { getErrorMessage } from "@/lib/pdf/loadPdf";
import { parsePageRanges } from "@/lib/utils";

/** Format 0-based indexes as a 1-based range string while keeping the given order ("5, 1-3"). */
export function formatOrderedPages(indexes: readonly number[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < indexes.length) {
    let j = i;
    while (j + 1 < indexes.length && indexes[j + 1] === indexes[j] + 1) j++;
    parts.push(j > i ? `${indexes[i] + 1}-${indexes[j] + 1}` : `${indexes[i] + 1}`);
    i = j + 1;
  }
  return parts.join(", ");
}

export interface PageSelectionControls {
  /** Raw text of the range input. */
  text: string;
  setText: (value: string) => void;
  pageCount: number | null;
  setPageCount: (count: number) => void;
  /** 0-based selected pages in the order they were entered. */
  selected: number[];
  /** Validation error for the current text (null when empty or valid). */
  error: string | null;
  toggle: (pageIndex: number) => void;
  selectAll: () => void;
  selectOdd: () => void;
  selectEven: () => void;
  invert: () => void;
  clear: () => void;
}

/** Keeps a typed page-range string and a clickable thumbnail selection in sync. */
export function usePageSelection(): PageSelectionControls {
  const [text, setText] = useState("");
  const [pageCount, setPageCountState] = useState<number | null>(null);

  const parsed = useMemo(() => {
    if (!text.trim() || !pageCount) return { selected: [] as number[], error: null as string | null };
    try {
      return { selected: parsePageRanges(text, pageCount), error: null };
    } catch (error) {
      return { selected: [] as number[], error: getErrorMessage(error) };
    }
  }, [text, pageCount]);

  const setPageCount = useCallback((count: number) => setPageCountState(count), []);

  const setSelection = useCallback((indexes: readonly number[]) => setText(formatOrderedPages(indexes)), []);

  const { selected } = parsed;
  const toggle = useCallback(
    (pageIndex: number) => {
      setSelection(selected.includes(pageIndex) ? selected.filter((i) => i !== pageIndex) : [...selected, pageIndex]);
    },
    [selected, setSelection],
  );

  const all = useMemo(() => Array.from({ length: pageCount ?? 0 }, (_, i) => i), [pageCount]);

  return {
    text,
    setText,
    pageCount,
    setPageCount,
    selected,
    error: parsed.error,
    toggle,
    selectAll: () => setSelection(all),
    selectOdd: () => setSelection(all.filter((i) => i % 2 === 0)),
    selectEven: () => setSelection(all.filter((i) => i % 2 === 1)),
    invert: () => setSelection(all.filter((i) => !selected.includes(i))),
    clear: () => setText(""),
  };
}

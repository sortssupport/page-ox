"use client";

import { useCallback, useMemo, useState } from "react";
import {
  createOrganizePages,
  deleteOrganizePages,
  duplicateOrganizePages,
  isOrganizeUnchanged,
  keepOnlyOrganizePages,
  moveOrganizePage,
  rotateOrganizePages,
  type OrganizePage,
} from "@/lib/pdf/organize";

const HISTORY_LIMIT = 50;

export interface OrganizeDocumentControls {
  pages: OrganizePage[];
  pageCount: number;
  selectedIds: string[];
  selectedPages: OrganizePage[];
  canUndo: boolean;
  canRedo: boolean;
  unchanged: boolean;
  /** Replace working document after a new file loads. */
  init: (pageCount: number) => void;
  clear: () => void;
  /** Commit a new page list onto the undo stack. */
  commit: (next: OrganizePage[] | ((current: OrganizePage[]) => OrganizePage[])) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
  move: (from: number, to: number) => void;
  rotateSelected: (angle: number) => void;
  rotateAll: (angle: number) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  /** Keep only the current selection (delete everything else). */
  keepOnlySelected: () => void;
  select: (id: string, mode?: "replace" | "toggle" | "range") => void;
  selectAll: () => void;
  clearSelection: () => void;
  isSelected: (id: string) => boolean;
}

/**
 * Clear document state for the Organize PDF tool: pages, multi-select, undo/redo.
 * Every mutating action pushes a snapshot so operations can be combined and reverted.
 */
export function useOrganizeDocument(): OrganizeDocumentControls {
  const [pageCount, setPageCount] = useState(0);
  const [pages, setPages] = useState<OrganizePage[]>([]);
  const [past, setPast] = useState<OrganizePage[][]>([]);
  const [future, setFuture] = useState<OrganizePage[][]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [anchorId, setAnchorId] = useState<string | null>(null);

  const pruneSelection = useCallback((list: OrganizePage[], ids: string[]) => {
    const valid = new Set(list.map((p) => p.id));
    return ids.filter((id) => valid.has(id));
  }, []);

  const init = useCallback((count: number) => {
    const initial = createOrganizePages(count);
    setPageCount(count);
    setPages(initial);
    setPast([]);
    setFuture([]);
    setSelectedIds([]);
    setAnchorId(null);
  }, []);

  const clear = useCallback(() => {
    setPageCount(0);
    setPages([]);
    setPast([]);
    setFuture([]);
    setSelectedIds([]);
    setAnchorId(null);
  }, []);

  const commit = useCallback(
    (next: OrganizePage[] | ((current: OrganizePage[]) => OrganizePage[])) => {
      setPages((current) => {
        const resolved = typeof next === "function" ? next(current) : next;
        if (resolved === current) return current;
        setPast((p) => [...p, current].slice(-HISTORY_LIMIT));
        setFuture([]);
        setSelectedIds((ids) => pruneSelection(resolved, ids));
        return resolved;
      });
    },
    [pruneSelection],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setPages((current) => {
        setFuture((f) => [current, ...f].slice(0, HISTORY_LIMIT));
        setSelectedIds((ids) => pruneSelection(previous, ids));
        return previous;
      });
      return p.slice(0, -1);
    });
  }, [pruneSelection]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const [next, ...rest] = f;
      setPages((current) => {
        setPast((p) => [...p, current].slice(-HISTORY_LIMIT));
        setSelectedIds((ids) => pruneSelection(next, ids));
        return next;
      });
      return rest;
    });
  }, [pruneSelection]);

  const reset = useCallback(() => {
    if (pageCount <= 0) return;
    commit(createOrganizePages(pageCount));
    setSelectedIds([]);
    setAnchorId(null);
  }, [commit, pageCount]);

  const move = useCallback(
    (from: number, to: number) => {
      commit((current) => moveOrganizePage(current, from, to));
    },
    [commit],
  );

  const rotateSelected = useCallback(
    (angle: number) => {
      commit((current) =>
        rotateOrganizePages(current, selectedIds, angle, { allIfEmpty: selectedIds.length === 0 }),
      );
    },
    [commit, selectedIds],
  );

  const rotateAll = useCallback(
    (angle: number) => {
      commit((current) => rotateOrganizePages(current, [], angle, { allIfEmpty: true }));
    },
    [commit],
  );

  const deleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commit((current) => deleteOrganizePages(current, selectedIds));
    setSelectedIds([]);
    setAnchorId(null);
  }, [commit, selectedIds]);

  const duplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commit((current) => duplicateOrganizePages(current, selectedIds));
  }, [commit, selectedIds]);

  const keepOnlySelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commit((current) => keepOnlyOrganizePages(current, selectedIds));
  }, [commit, selectedIds]);

  const select = useCallback(
    (id: string, mode: "replace" | "toggle" | "range" = "replace") => {
      if (mode === "toggle") {
        setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
        setAnchorId(id);
        return;
      }

      if (mode === "range" && anchorId) {
        const from = pages.findIndex((p) => p.id === anchorId);
        const to = pages.findIndex((p) => p.id === id);
        if (from !== -1 && to !== -1) {
          const [a, b] = from < to ? [from, to] : [to, from];
          setSelectedIds(pages.slice(a, b + 1).map((p) => p.id));
          return;
        }
      }

      setSelectedIds([id]);
      setAnchorId(id);
    },
    [anchorId, pages],
  );

  const selectAll = useCallback(() => {
    setSelectedIds(pages.map((p) => p.id));
    setAnchorId(pages[0]?.id ?? null);
  }, [pages]);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const isSelected = useCallback((id: string) => selectedIds.includes(id), [selectedIds]);

  const selectedPages = useMemo(
    () => pages.filter((p) => selectedIds.includes(p.id)),
    [pages, selectedIds],
  );

  const unchanged = pageCount === 0 || isOrganizeUnchanged(pages, pageCount);

  return {
    pages,
    pageCount,
    selectedIds,
    selectedPages,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    unchanged,
    init,
    clear,
    commit,
    undo,
    redo,
    reset,
    move,
    rotateSelected,
    rotateAll,
    deleteSelected,
    duplicateSelected,
    keepOnlySelected,
    select,
    selectAll,
    clearSelection,
    isSelected,
  };
}

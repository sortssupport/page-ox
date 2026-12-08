"use client";

import { useRef, useState, type ReactNode, type TouchEvent as ReactTouchEvent } from "react";
import { cn } from "@/lib/utils";

interface SortableGridProps<T extends { id: string }> {
  items: readonly T[];
  /** Called when an item is dropped on another position. */
  onMove: (from: number, to: number) => void;
  renderItem: (item: T, index: number) => ReactNode;
  disabled?: boolean;
  label: string;
  className?: string;
}

/**
 * Grid reorderable via HTML5 drag-and-drop (desktop) and touch drag (mobile).
 * Action buttons inside tiles still work — touch drag only starts from a longer press / drag on the tile.
 */
export function SortableGrid<T extends { id: string }>({
  items,
  onMove,
  renderItem,
  disabled,
  label,
  className,
}: SortableGridProps<T>) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const touchRef = useRef<{
    from: number;
    startX: number;
    startY: number;
    dragging: boolean;
    pointerId?: number;
  } | null>(null);

  function clear() {
    setDragIndex(null);
    setOverIndex(null);
    touchRef.current = null;
  }

  function indexFromPoint(clientX: number, clientY: number): number | null {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el || !listRef.current) return null;
    const li = el.closest("li[data-sort-index]");
    if (!li || !listRef.current.contains(li)) return null;
    const raw = li.getAttribute("data-sort-index");
    if (raw == null) return null;
    const index = Number(raw);
    return Number.isInteger(index) ? index : null;
  }

  function onTouchStart(index: number, event: ReactTouchEvent) {
    if (disabled) return;
    // Ignore touches that start on buttons / interactive controls inside the tile.
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, textarea, select, [role='button']")) return;

    const touch = event.touches[0];
    if (!touch) return;
    touchRef.current = {
      from: index,
      startX: touch.clientX,
      startY: touch.clientY,
      dragging: false,
    };
  }

  function onTouchMove(event: ReactTouchEvent) {
    const state = touchRef.current;
    if (!state || disabled) return;
    const touch = event.touches[0];
    if (!touch) return;

    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;
    if (!state.dragging && Math.hypot(dx, dy) < 10) return;

    if (!state.dragging) {
      state.dragging = true;
      setDragIndex(state.from);
    }

    // Prevent page scroll while dragging a tile.
    event.preventDefault();
    const over = indexFromPoint(touch.clientX, touch.clientY);
    if (over !== null && over !== overIndex) setOverIndex(over);
  }

  function onTouchEnd(event: ReactTouchEvent) {
    const state = touchRef.current;
    if (!state) return;
    if (state.dragging) {
      const touch = event.changedTouches[0];
      const over = touch ? indexFromPoint(touch.clientX, touch.clientY) : overIndex;
      if (over !== null && over !== state.from) onMove(state.from, over);
    }
    clear();
  }

  return (
    <ul
      ref={listRef}
      aria-label={label}
      className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5", className)}
    >
      {items.map((item, index) => (
        <li
          key={item.id}
          data-sort-index={index}
          draggable={!disabled}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", String(index));
            setDragIndex(index);
          }}
          onDragOver={(event) => {
            if (dragIndex === null) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            if (overIndex !== index) setOverIndex(index);
          }}
          onDrop={(event) => {
            event.preventDefault();
            if (dragIndex !== null && dragIndex !== index) onMove(dragIndex, index);
            clear();
          }}
          onDragEnd={clear}
          onTouchStart={(e) => onTouchStart(index, e)}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={clear}
          className={cn(
            "touch-none rounded-xl transition-all duration-150 sm:touch-auto",
            !disabled && "cursor-grab active:cursor-grabbing",
            dragIndex === index && "opacity-40 scale-[0.98]",
            overIndex === index && dragIndex !== null && dragIndex !== index && "ring-2 ring-blue ring-offset-2",
          )}
        >
          {/* Allow button taps on touch: restore auto on interactive children via CSS isn't trivial;
              TileButton clicks still work because touchstart returns early on buttons. */}
          <div className="touch-auto">{renderItem(item, index)}</div>
        </li>
      ))}
    </ul>
  );
}

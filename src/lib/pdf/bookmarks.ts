import {
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRef,
  type PDFDocument,
} from "pdf-lib";
import { destroyPdfJs, loadPdfJs, loadPdfLib, savePdf } from "./loadPdf";
import type { BasePdfOptions, PdfInput, PdfResult } from "./types";
import { throwIfAborted } from "@/lib/utils";

export interface PdfBookmark {
  /** Stable within one read/edit session. */
  id: string;
  title: string;
  /** 1-based destination page. */
  page: number;
  parentId?: string;
}

export interface BookmarkReadResult {
  bookmarks: PdfBookmark[];
  pageCount: number;
  warnings: string[];
}

interface PdfJsOutlineItem {
  title?: string;
  dest?: string | unknown[] | null;
  items?: PdfJsOutlineItem[];
}

/** Read the document outline with PDF.js and resolve its destinations to page numbers. */
export async function readPdfBookmarks(
  input: PdfInput,
  options: { password?: string; maxSizeMB?: number; signal?: AbortSignal } = {},
): Promise<BookmarkReadResult> {
  const doc = await loadPdfJs(input, options);
  try {
    const outline = (await doc.getOutline()) as PdfJsOutlineItem[] | null;
    const bookmarks: PdfBookmark[] = [];
    const warnings: string[] = [];

    const visit = async (items: PdfJsOutlineItem[], parentId?: string, path = ""): Promise<void> => {
      for (let index = 0; index < items.length; index++) {
        throwIfAborted(options.signal);
        const item = items[index];
        const id = `bookmark-${path}${index + 1}`;
        const page = await resolveDestinationPage(doc, item.dest);
        if (page === null) {
          warnings.push(`"${item.title?.trim() || "Untitled bookmark"}" has an unsupported destination and was skipped.`);
        } else {
          bookmarks.push({
            id,
            title: item.title?.trim() || "Untitled bookmark",
            page,
            parentId,
          });
          if (item.items?.length) await visit(item.items, id, `${path}${index + 1}-`);
          continue;
        }
        // Keep readable children even when their parent destination is unsupported.
        if (item.items?.length) await visit(item.items, parentId, `${path}${index + 1}-`);
      }
    };

    if (outline) await visit(outline);
    return { bookmarks, pageCount: doc.numPages, warnings };
  } finally {
    await destroyPdfJs(doc);
  }
}

async function resolveDestinationPage(
  doc: Awaited<ReturnType<typeof loadPdfJs>>,
  destination: PdfJsOutlineItem["dest"],
): Promise<number | null> {
  try {
    let dest = destination;
    if (typeof dest === "string") dest = (await doc.getDestination(dest)) as unknown[] | null;
    if (!Array.isArray(dest) || !dest[0]) return null;
    const target = dest[0] as Parameters<typeof doc.getPageIndex>[0];
    return (await doc.getPageIndex(target)) + 1;
  } catch {
    return null;
  }
}

/** Rebuild the outline tree from the supplied editable bookmark list. */
export async function writePdfBookmarks(
  input: PdfInput,
  bookmarks: readonly PdfBookmark[],
  options: BasePdfOptions = {},
): Promise<PdfResult> {
  throwIfAborted(options.signal);
  const doc = await loadPdfLib(input);
  validateBookmarks(bookmarks, doc.getPageCount());
  options.onProgress?.(20, "Building bookmark outline");

  if (bookmarks.length === 0) {
    doc.catalog.delete(PDFName.of("Outlines"));
    options.onProgress?.(90, "Saving PDF");
    return { blob: await savePdf(doc), pageCount: doc.getPageCount() };
  }

  buildOutline(doc, bookmarks);
  throwIfAborted(options.signal);
  options.onProgress?.(90, "Saving PDF");
  const blob = await savePdf(doc);
  options.onProgress?.(100, "Done");
  return { blob, pageCount: doc.getPageCount() };
}

function validateBookmarks(bookmarks: readonly PdfBookmark[], pageCount: number): void {
  const ids = new Set<string>();
  for (const bookmark of bookmarks) {
    if (!bookmark.id || ids.has(bookmark.id)) throw new Error("Every bookmark must have a unique ID.");
    ids.add(bookmark.id);
    if (!bookmark.title.trim()) throw new Error("Bookmark titles cannot be empty.");
    if (!Number.isInteger(bookmark.page) || bookmark.page < 1 || bookmark.page > pageCount) {
      throw new Error(`Bookmark "${bookmark.title}" points to page ${bookmark.page}, but this PDF has ${pageCount} pages.`);
    }
  }
  for (const bookmark of bookmarks) {
    if (bookmark.parentId && !ids.has(bookmark.parentId)) {
      throw new Error(`Bookmark "${bookmark.title}" has a missing parent.`);
    }
    const seen = new Set<string>([bookmark.id]);
    let parentId = bookmark.parentId;
    while (parentId) {
      if (seen.has(parentId)) throw new Error("Bookmark hierarchy cannot contain a cycle.");
      seen.add(parentId);
      parentId = bookmarks.find((candidate) => candidate.id === parentId)?.parentId;
    }
  }
}

interface OutlineNode {
  bookmark: PdfBookmark;
  dict: PDFDict;
  ref: PDFRef;
  children: OutlineNode[];
}

function buildOutline(doc: PDFDocument, bookmarks: readonly PdfBookmark[]): void {
  const { context } = doc;
  const root = PDFDict.withContext(context);
  const rootRef = context.register(root);
  root.set(PDFName.of("Type"), PDFName.of("Outlines"));

  const byId = new Map<string, OutlineNode>();
  for (const bookmark of bookmarks) {
    const dict = PDFDict.withContext(context);
    const ref = context.register(dict);
    byId.set(bookmark.id, { bookmark, dict, ref, children: [] });
  }

  const top: OutlineNode[] = [];
  for (const bookmark of bookmarks) {
    const node = byId.get(bookmark.id)!;
    const parent = bookmark.parentId ? byId.get(bookmark.parentId) : undefined;
    (parent ? parent.children : top).push(node);
  }

  const linkSiblings = (nodes: OutlineNode[], parentRef: PDFRef): number => {
    let descendants = 0;
    nodes.forEach((node, index) => {
      node.dict.set(PDFName.of("Title"), PDFHexString.fromText(node.bookmark.title.trim()));
      node.dict.set(PDFName.of("Parent"), parentRef);
      node.dict.set(
        PDFName.of("Dest"),
        context.obj([doc.getPage(node.bookmark.page - 1).ref, PDFName.of("Fit")]),
      );
      if (index > 0) node.dict.set(PDFName.of("Prev"), nodes[index - 1].ref);
      if (index + 1 < nodes.length) node.dict.set(PDFName.of("Next"), nodes[index + 1].ref);

      if (node.children.length > 0) {
        node.dict.set(PDFName.of("First"), node.children[0].ref);
        node.dict.set(PDFName.of("Last"), node.children[node.children.length - 1].ref);
        const childCount = linkSiblings(node.children, node.ref);
        node.dict.set(PDFName.of("Count"), PDFNumber.of(childCount));
        descendants += childCount;
      }
      descendants++;
    });
    return descendants;
  };

  root.set(PDFName.of("First"), top[0].ref);
  root.set(PDFName.of("Last"), top[top.length - 1].ref);
  root.set(PDFName.of("Count"), PDFNumber.of(linkSiblings(top, rootRef)));
  doc.catalog.set(PDFName.of("Outlines"), rootRef);
  doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
}

/** Low-level destination helper exposed for focused tests. */
export function isOutlineDestination(value: unknown): value is PDFArray {
  return value instanceof PDFArray;
}

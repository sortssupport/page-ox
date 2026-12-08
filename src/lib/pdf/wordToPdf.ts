import JSZip from "jszip";
import { getBaseName, getExtension, throwIfAborted } from "@/lib/utils";
import type { DocxEngine } from "@/lib/pdf/wordToPdfTypes";
import { WORD_TO_PDF_LIMITATIONS, WORD_TO_PDF_NOTE } from "@/lib/pdf/wordToPdfTypes";

export { WORD_TO_PDF_LIMITATIONS, WORD_TO_PDF_NOTE };

export interface WordToPdfOptions {
  signal?: AbortSignal;
  onProgress?: (percent: number, message?: string) => void;
}

export interface WordToPdfFileResult {
  sourceName: string;
  filename: string;
  blob: Blob;
  engine: DocxEngine;
}

export interface WordToPdfBatchResult {
  /** One PDF per input when a single file was converted; otherwise the ZIP blob is in `archive`. */
  files: WordToPdfFileResult[];
  /** Present when multiple inputs were converted together. */
  archive?: { blob: Blob; filename: string };
  engine: DocxEngine;
  note: string;
}

const MAX_FILES = 10;
const MAX_DOCX_BYTES = 40 * 1024 * 1024;
const MAX_BATCH_BYTES = 50 * 1024 * 1024;
const ALLOWED_TAGS = new Set([
  "p", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "em", "i", "u", "s", "sub", "sup",
  "ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "blockquote", "pre", "code",
  "br", "hr", "img", "a",
]);

function isDocxBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

/** Convert the DOCX package to Mammoth HTML without enabling external file access. */
export async function extractDocxHtml(arrayBuffer: ArrayBuffer): Promise<string> {
  if (!isDocxBytes(new Uint8Array(arrayBuffer))) {
    throw new Error("This is not a valid .docx file. Choose an Office Open XML Word document.");
  }

  const mammoth = (await import("mammoth")).default;
  const input =
    typeof window === "undefined"
      ? { buffer: new Uint8Array(arrayBuffer) }
      : { arrayBuffer };
  const result = await mammoth.convertToHtml(
    input,
    {
      convertImage: mammoth.images.imgElement(async (image) => ({
        src: `data:${image.contentType};base64,${await image.read("base64")}`,
      })),
    },
  );
  const errors = result.messages.filter((message) => message.type === "error");
  if (errors.length > 0) {
    throw new Error("This .docx file is damaged or uses unsupported document features.");
  }
  if (!result.value.trim()) throw new Error("This .docx file does not contain any readable content.");
  return result.value;
}

function appendSafeNodes(source: Node, target: Node): void {
  for (const child of Array.from(source.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      target.appendChild(document.createTextNode(child.textContent ?? ""));
      continue;
    }
    if (!(child instanceof Element)) continue;

    const tag = child.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      appendSafeNodes(child, target);
      continue;
    }

    const safeElement = document.createElement(tag);
    if (tag === "img") {
      const sourceUrl = child.getAttribute("src") ?? "";
      if (!/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(sourceUrl)) continue;
      safeElement.setAttribute("src", sourceUrl);
      const alt = child.getAttribute("alt");
      if (alt) safeElement.setAttribute("alt", alt);
    }
    target.appendChild(safeElement);
    appendSafeNodes(child, safeElement);
  }
}

function safeDocumentFragment(html: string): DocumentFragment {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const fragment = document.createDocumentFragment();
  appendSafeNodes(parsed.body, fragment);
  return fragment;
}

async function renderHtmlToPdf(html: string, signal?: AbortSignal): Promise<Blob> {
  throwIfAborted(signal);
  const { jsPDF } = await import("jspdf");
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-10000px;top:0;width:760px;padding:24px;background:#fff;color:#111;" +
    "font:16px/1.5 Arial,sans-serif;overflow-wrap:anywhere;";
  const styles = document.createElement("style");
  styles.textContent = [
    "h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.2em 0 .45em;break-after:avoid}",
    "p,ul,ol,blockquote,pre,table{margin:.65em 0}",
    "ul,ol{padding-left:2em}li{margin:.2em 0}",
    "table{border-collapse:collapse;width:100%;table-layout:auto}",
    "th,td{border:1px solid #888;padding:6px;vertical-align:top}",
    "img{max-width:100%;height:auto}blockquote{border-left:3px solid #aaa;padding-left:1em}",
    "pre{white-space:pre-wrap}hr{border:0;border-top:1px solid #aaa}",
  ].join("");
  host.append(styles, safeDocumentFragment(html));
  document.body.appendChild(host);

  try {
    const images = Array.from(host.querySelectorAll("img"));
    await Promise.all(
      images.map((image) =>
        image.decode().catch(() => {
          throw new Error("An embedded image could not be rendered. Remove it from the document and try again.");
        }),
      ),
    );
    throwIfAborted(signal);
    await document.fonts.ready;

    const pdf = new jsPDF({ format: "a4", unit: "mm" });
    await pdf.html(host, {
      x: 10,
      y: 10,
      width: 190,
      windowWidth: 760,
      margin: [10, 10, 10, 10],
      autoPaging: "text",
      html2canvas: { scale: 1, backgroundColor: "#ffffff", useCORS: false, allowTaint: false },
    });
    throwIfAborted(signal);
    return pdf.output("blob");
  } finally {
    host.remove();
  }
}

function validateFiles(files: readonly File[]): void {
  if (files.length === 0) throw new Error("Select at least one .docx file.");
  if (files.length > MAX_FILES) throw new Error(`You can convert up to ${MAX_FILES} files at once.`);

  let totalBytes = 0;
  for (const file of files) {
    if (getExtension(file.name) !== ".docx") throw new Error(`"${file.name}" is not a .docx file.`);
    if (file.size === 0) throw new Error(`"${file.name}" is empty.`);
    if (file.size > MAX_DOCX_BYTES) throw new Error(`"${file.name}" exceeds the 40 MB per-file limit.`);
    totalBytes += file.size;
  }
  if (totalBytes > MAX_BATCH_BYTES) throw new Error("The combined upload size must be 50 MB or less.");
}

/** Convert DOCX documents entirely in the browser, then package multiple PDFs as a ZIP. */
export async function wordToPdf(
  files: File | readonly File[],
  options: WordToPdfOptions = {},
): Promise<WordToPdfBatchResult> {
  const list = (Array.isArray(files) ? [...files] : [files as File]).filter(Boolean);
  validateFiles(list);

  const { signal, onProgress } = options;
  const results: WordToPdfFileResult[] = [];
  for (const [index, file] of list.entries()) {
    throwIfAborted(signal);
    onProgress?.(Math.round((index / list.length) * 90), `Reading ${file.name} in your browser…`);
    const html = await extractDocxHtml(await file.arrayBuffer());
    throwIfAborted(signal);
    onProgress?.(Math.round(((index + 0.5) / list.length) * 90), `Rendering ${file.name} to PDF…`);
    const blob = await renderHtmlToPdf(html, signal);
    results.push({
      sourceName: file.name,
      filename: `${getBaseName(file.name)}.pdf`,
      blob,
      engine: "browser",
    });
  }

  onProgress?.(95, "Preparing your download…");
  let archive: WordToPdfBatchResult["archive"];
  if (results.length > 1) {
    const zip = new JSZip();
    const filenames = new Map<string, number>();
    for (const result of results) {
      const count = filenames.get(result.filename) ?? 0;
      filenames.set(result.filename, count + 1);
      const filename = count === 0
        ? result.filename
        : result.filename.replace(/\.pdf$/i, `_${count + 1}.pdf`);
      zip.file(filename, result.blob);
    }
    archive = {
      blob: await zip.generateAsync({ type: "blob", mimeType: "application/zip" }),
      filename: "word-to-pdf.zip",
    };
  }

  onProgress?.(100, "Done");
  return {
    files: archive ? [] : results,
    ...(archive ? { archive } : {}),
    engine: "browser",
    note: WORD_TO_PDF_NOTE,
  };
}

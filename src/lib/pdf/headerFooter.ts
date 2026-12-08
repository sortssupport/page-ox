import { degrees, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { loadPdfLib, resolvePageSelection, savePdf } from "./loadPdf";
import type { PageSelection, PdfInput, PdfResult } from "./types";

export type HeaderFooterAlignment = "left" | "center" | "right";

export interface HeaderFooterOptions {
  headerText?: string;
  footerText?: string;
  showPageNumbers?: boolean;
  pageNumberFormat?: string;
  includeDate?: boolean;
  date?: Date;
  fontSize?: number;
  color?: string;
  alignment?: HeaderFooterAlignment;
  margin?: number;
  pages?: PageSelection;
}

/** Add single-line headers and footers. Tokens: {n}, {total}, and {date}. */
export async function addHeaderFooter(input: PdfInput, options: HeaderFooterOptions = {}): Promise<PdfResult> {
  const doc = await loadPdfLib(input);
  const pageCount = doc.getPageCount();
  const targets = options.pages === undefined ? doc.getPageIndices() : resolvePageSelection(options.pages, pageCount);
  if (targets.length === 0) throw new Error("Select at least one page.");

  const fontSize = Math.min(72, Math.max(6, options.fontSize ?? 10));
  const margin = Math.max(6, options.margin ?? 24);
  const color = parseHexColor(options.color ?? "#334155");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const date = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" }).format(
    options.date ?? new Date(),
  );

  for (const index of targets) {
    const tokens = { n: String(index + 1), total: String(pageCount), date };
    const header = applyTokens(options.headerText ?? "", tokens);
    const numberText = options.showPageNumbers
      ? applyTokens(options.pageNumberFormat?.trim() || "Page {n} of {total}", tokens)
      : "";
    const footerBase = applyTokens(options.footerText ?? "", tokens);
    const footer = [footerBase, numberText, options.includeDate && !footerBase.includes(date) ? date : ""]
      .filter(Boolean)
      .join(" · ");
    if (header) drawLine(doc.getPage(index), header, "header", font, fontSize, color, options.alignment ?? "center", margin);
    if (footer) drawLine(doc.getPage(index), footer, "footer", font, fontSize, color, options.alignment ?? "center", margin);
  }

  return { blob: await savePdf(doc), pageCount };
}

function applyTokens(text: string, values: { n: string; total: string; date: string }): string {
  return text
    .replace(/\{n\}/gi, values.n)
    .replace(/\{total\}/gi, values.total)
    .replace(/\{date\}/gi, values.date)
    .replace(/\s*[\r\n]+\s*/g, " ")
    .trim();
}

function drawLine(
  page: PDFPage,
  text: string,
  position: "header" | "footer",
  font: PDFFont,
  fontSize: number,
  color: ReturnType<typeof rgb>,
  alignment: HeaderFooterAlignment,
  margin: number,
) {
  ensureEncodable(text, font);
  const textWidth = font.widthOfTextAtSize(text, fontSize);
  const textHeight = font.heightAtSize(fontSize, { descender: false });
  const { width: pageWidth, height: pageHeight } = page.getSize();
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  const rotated = rotation === 90 || rotation === 270;
  const visibleWidth = rotated ? pageHeight : pageWidth;
  const visibleHeight = rotated ? pageWidth : pageHeight;
  const cx =
    alignment === "left"
      ? margin + textWidth / 2
      : alignment === "right"
        ? visibleWidth - margin - textWidth / 2
        : visibleWidth / 2;
  const cy = position === "header" ? visibleHeight - margin - textHeight / 2 : margin + textHeight / 2;

  let ux = cx;
  let uy = cy;
  if (rotation === 90) {
    ux = pageWidth - cy;
    uy = cx;
  } else if (rotation === 180) {
    ux = pageWidth - cx;
    uy = pageHeight - cy;
  } else if (rotation === 270) {
    ux = cy;
    uy = pageHeight - cx;
  }
  const angle = (rotation * Math.PI) / 180;
  const x = ux - (textWidth / 2) * Math.cos(angle) + (textHeight / 2) * Math.sin(angle);
  const y = uy - (textWidth / 2) * Math.sin(angle) - (textHeight / 2) * Math.cos(angle);
  const media = page.getMediaBox();
  page.drawText(text, { x: media.x + x, y: media.y + y, size: fontSize, font, color, rotate: degrees(rotation) });
}

function ensureEncodable(text: string, font: PDFFont) {
  const supported = new Set(font.getCharacterSet());
  if (!Array.from(text).every((character) => supported.has(character.codePointAt(0)!))) {
    throw new Error("Header and footer text currently supports Latin characters only.");
  }
}

function parseHexColor(value: string) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) throw new Error("Enter a valid hex color such as #334155.");
  let hex = match[1];
  if (hex.length === 3) hex = Array.from(hex, (character) => character + character).join("");
  return rgb(
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
  );
}

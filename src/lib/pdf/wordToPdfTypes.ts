export type DocxEngine = "libreoffice" | "gotenberg";

export interface DocxEngineStatus {
  available: boolean;
  engine: DocxEngine | null;
  detail: string;
}

export const WORD_TO_PDF_NOTE =
  "Conversion uses LibreOffice Writer’s real PDF export (via local LibreOffice or a Gotenberg service). " +
  "Most fonts, headings, tables, images, page breaks and alignment are preserved. " +
  "Macros, some ActiveX/OLE objects, legacy .doc files, and password-protected documents are not supported. " +
  "Very complex desktop-publishing layouts may still differ slightly from Microsoft Word.";

export const WORD_TO_PDF_LIMITATIONS = [
  "Requires a server-side LibreOffice engine (local install or Gotenberg). This is not HTML/text extraction.",
  "Legacy .doc must be re-saved as .docx first.",
  "Password-protected or corrupted packages are rejected.",
  "Macros and some embedded OLE/ActiveX objects are not executed or fully preserved.",
  "Exact Word typography can vary when fonts are missing on the conversion host — install common fonts on the server for best results.",
] as const;

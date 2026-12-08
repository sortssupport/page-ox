export type DocxEngine = "browser";

export const WORD_TO_PDF_NOTE =
  "Your document stays on your device. Mammoth extracts document structure and jsPDF renders it through your browser; " +
  "complex Word layouts, fonts, tables and page breaks may not match Microsoft Word exactly.";

export const WORD_TO_PDF_LIMITATIONS = [
  "Conversion runs locally in your browser; your document is never uploaded.",
  "Legacy .doc files must be re-saved as .docx first.",
  "Password-protected or corrupted documents cannot be converted.",
  "Complex layouts, embedded objects, fonts and page breaks may need adjustment in the PDF.",
] as const;

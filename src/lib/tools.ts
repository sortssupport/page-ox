export type ToolCategory = "manage" | "convert" | "edit" | "security" | "advanced" | "ai";

export type ToolId =
  | "merge-pdf"
  | "split-pdf"
  | "compress-pdf"
  | "rotate-pdf"
  | "extract-pdf-pages"
  | "delete-pdf-pages"
  | "reorder-pdf-pages"
  | "organize-pdf"
  | "resize-pdf"
  | "pdf-to-jpg"
  | "jpg-to-pdf"
  | "pdf-to-png"
  | "png-to-pdf"
  | "word-to-pdf"
  | "pdf-to-word"
  | "pdf-to-csv"
  | "add-watermark-to-pdf"
  | "header-footer-pdf"
  | "edit-pdf-metadata"
  | "add-pdf-bookmarks"
  | "flatten-pdf"
  | "remove-pdf-annotations"
  | "extract-images-from-pdf"
  | "extract-text-from-pdf";

export interface ToolAccept {
  /** MIME types accepted, e.g. ["application/pdf"]. */
  mimeTypes: string[];
  /** Lowercase extensions with leading dot, e.g. [".pdf"]. */
  extensions: string[];
}

export interface ToolDefinition {
  id: ToolId;
  slug: ToolId;
  name: string;
  shortDescription: string;
  longDescription: string;
  category: ToolCategory;
  /** lucide-react icon export name (e.g. "Merge"). */
  icon: string;
  href: string;
  keywords: string[];
  popular: boolean;
  accepts: ToolAccept;
  maxFiles: number;
  maxFileSizeMB: number;
  /** True when files are uploaded to our server for processing (everything else runs in the browser). */
  processedOnServer?: boolean;
}

export const DEFAULT_MAX_FILE_SIZE_MB = 50;

const PDF_ACCEPT: ToolAccept = {
  mimeTypes: ["application/pdf"],
  extensions: [".pdf"],
};

const IMAGE_ACCEPT: ToolAccept = {
  mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp"],
  extensions: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"],
};

const PNG_ACCEPT: ToolAccept = {
  mimeTypes: ["image/png"],
  extensions: [".png"],
};

const WORD_ACCEPT: ToolAccept = {
  mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  extensions: [".docx"],
};

type ToolInput = Omit<ToolDefinition, "slug" | "href" | "maxFileSizeMB"> & {
  maxFileSizeMB?: number;
};

function defineTool(tool: ToolInput): ToolDefinition {
  return {
    ...tool,
    slug: tool.id,
    href: `/${tool.id}`,
    maxFileSizeMB: tool.maxFileSizeMB ?? DEFAULT_MAX_FILE_SIZE_MB,
  };
}

export const ALL_TOOLS: readonly ToolDefinition[] = [
  defineTool({
    id: "merge-pdf",
    name: "Merge PDF",
    shortDescription: "Combine multiple PDF files into one document.",
    longDescription:
      "Merge several PDF files into a single document in the order you choose. Everything runs in your browser, so your files stay private and never get uploaded to a server.",
    category: "manage",
    icon: "Merge",
    keywords: ["merge pdf", "combine pdf", "join pdf", "append pdf", "pdf merger", "merge pdf online"],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 50,
  }),
  defineTool({
    id: "split-pdf",
    name: "Split PDF",
    shortDescription: "Split a PDF into single pages or custom page ranges.",
    longDescription:
      "Separate one PDF into multiple files - one per page, by custom ranges such as 1-5 and 8-12, every N pages, or pages you select from thumbnails. Download each file or a ZIP. Everything runs in your browser.",
    category: "manage",
    icon: "Split",
    keywords: ["split pdf", "split pdf online", "separate pdf", "divide pdf", "pdf splitter", "break pdf"],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "compress-pdf",
    name: "Compress PDF",
    shortDescription: "Reduce PDF file size while keeping it readable.",
    longDescription:
      "Shrink large PDF files by optimizing structure and recompressing images and pages. Choose low, recommended or high compression and see the exact size reduction. If a file can't be made smaller, we tell you honestly.",
    category: "manage",
    icon: "FileArchive",
    keywords: ["compress pdf", "compress pdf online", "reduce pdf size", "shrink pdf", "pdf compressor", "optimize pdf"],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "rotate-pdf",
    name: "Rotate PDF",
    shortDescription: "Rotate all or selected PDF pages by 90, 180 or 270 degrees.",
    longDescription:
      "Fix sideways or upside-down pages permanently. Rotate individual pages, a selection, or the whole document with live thumbnail preview, then download a PDF with real /Rotate values written by pdf-lib.",
    category: "edit",
    icon: "RotateCw",
    keywords: ["rotate pdf", "rotate pdf online", "turn pdf", "flip pdf pages", "rotate pdf pages", "pdf rotator"],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "extract-pdf-pages",
    name: "Extract PDF Pages",
    shortDescription: "Pull specific pages out of a PDF into a new file.",
    longDescription:
      "Select pages by thumbnail or ranges like 1-3, 5, 8-10 and extract them into one PDF or multiple files (with ZIP download). Page size and orientation are preserved.",
    category: "manage",
    icon: "FileOutput",
    keywords: [
      "extract pdf pages",
      "extract pdf pages online",
      "pull pages from pdf",
      "select pdf pages",
      "save pages from pdf",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "delete-pdf-pages",
    name: "Delete PDF Pages",
    shortDescription: "Remove unwanted pages from a PDF.",
    longDescription:
      "Delete blank, duplicate or confidential pages from your PDF. Pick pages visually or by range, see how many remain, and download the cleaned document. At least one page must stay.",
    category: "manage",
    icon: "FileX",
    keywords: [
      "delete pdf pages",
      "delete pdf pages online",
      "remove pdf pages",
      "remove pages from pdf",
      "cut pdf pages",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "reorder-pdf-pages",
    name: "Reorder PDF Pages",
    shortDescription: "Rearrange the page order of a PDF.",
    longDescription:
      "Drag or touch-drag page thumbnails into a new order, move pages left/right or to the start/end, then download the rearranged PDF. Content, size and orientation are preserved.",
    category: "manage",
    icon: "ArrowUpDown",
    keywords: [
      "reorder pdf pages",
      "reorder pdf online",
      "rearrange pdf pages",
      "sort pdf pages",
      "move pdf pages",
      "change pdf page order",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "organize-pdf",
    name: "Organize PDF Pages",
    shortDescription: "Reorder, rotate, delete, duplicate and extract PDF pages.",
    longDescription:
      "A complete page manager with thumbnails, multi-select, drag-and-drop reorder, rotate, delete, duplicate, extract, undo/redo and reset. Every edit combines into one pdf-lib export.",
    category: "manage",
    icon: "LayoutGrid",
    keywords: [
      "organize pdf",
      "organize pdf pages",
      "organize pdf online",
      "pdf page manager",
      "arrange pdf pages",
      "manage pdf pages",
      "reorder rotate delete pdf",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "resize-pdf",
    name: "Resize PDF",
    shortDescription: "Change PDF page size to A4, Letter, Legal or custom dimensions.",
    longDescription:
      "Scale pages to A4, A3, A5, Letter, Legal or a custom width and height. Choose portrait or landscape, set margins, and preserve content proportions. Preview dimensions before downloading.",
    category: "manage",
    icon: "Scaling",
    keywords: [
      "resize pdf",
      "resize pdf online",
      "change pdf page size",
      "pdf to a4",
      "pdf to letter",
      "scale pdf pages",
      "pdf page dimensions",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "pdf-to-jpg",
    name: "PDF to JPG",
    shortDescription: "Convert PDF pages into high-quality JPG images.",
    longDescription:
      "Render PDF pages with PDF.js to real JPG files. Pick pages, set quality (10–100%) and DPI, preview dimensions and sizes, then download individually or as a ZIP. Large documents use a Web Worker when available.",
    category: "convert",
    icon: "FileImage",
    keywords: [
      "pdf to jpg",
      "pdf to jpeg",
      "pdf to jpg online",
      "convert pdf to jpg",
      "pdf to image",
      "pdf to picture",
      "pdf pages to jpg",
      "image",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "jpg-to-pdf",
    name: "JPG to PDF",
    shortDescription: "Turn JPG and other images into a PDF.",
    longDescription:
      "Combine one or more images into a PDF with drag-and-drop ordering, A4/A3/Letter/custom sizes, portrait or landscape, margins, and Fit or Fill placement. Images keep their aspect ratio — no stretching.",
    category: "convert",
    icon: "Image",
    keywords: [
      "jpg to pdf",
      "jpeg to pdf",
      "image to pdf",
      "jpg to pdf online",
      "photo to pdf",
      "convert images to pdf",
      "image",
    ],
    popular: true,
    accepts: IMAGE_ACCEPT,
    maxFiles: 100,
  }),
  defineTool({
    id: "pdf-to-png",
    name: "PDF to PNG",
    shortDescription: "Convert PDF pages into high-quality PNG images.",
    longDescription:
      "Render every PDF page (or a selection) to lossless PNG with configurable DPI. Preview images, download individually or as a ZIP. Processing stays in your browser.",
    category: "convert",
    icon: "Images",
    keywords: [
      "pdf to png",
      "pdf to png online",
      "convert pdf to png",
      "pdf to image",
      "pdf pages to png",
      "lossless pdf image",
      "image",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "png-to-pdf",
    name: "PNG to PDF",
    shortDescription: "Combine PNG images into a single PDF.",
    longDescription:
      "Upload multiple PNG files, reorder them, choose A4/A3/Letter/custom page sizes, portrait or landscape, and margins. Preview the layout and download a real PDF — all in your browser.",
    category: "convert",
    icon: "FilePlus",
    keywords: [
      "png to pdf",
      "png to pdf online",
      "convert png to pdf",
      "image to pdf",
      "png images to pdf",
      "image",
    ],
    popular: true,
    accepts: PNG_ACCEPT,
    maxFiles: 100,
  }),
  defineTool({
    id: "word-to-pdf",
    name: "Word to PDF",
    processedOnServer: true,
    shortDescription: "Convert Word (.docx) to PDF with LibreOffice.",
    longDescription:
      "Convert DOCX to PDF using a genuine LibreOffice Writer export (local or Gotenberg) — not HTML/text extraction. Preserves headings, tables, images and page breaks as accurately as the engine allows. Legacy .doc must be re-saved as .docx.",
    category: "convert",
    icon: "FileText",
    keywords: [
      "word to pdf",
      "docx to pdf",
      "word to pdf online",
      "convert word to pdf",
      "docx to pdf libreoffice",
      "doc to pdf",
    ],
    popular: true,
    accepts: WORD_ACCEPT,
    maxFiles: 10,
    maxFileSizeMB: 40,
  }),
  defineTool({
    id: "pdf-to-word",
    name: "PDF to Word",
    shortDescription: "Convert PDF text into an editable Word DOCX.",
    longDescription:
      "Extract text with PDF.js, detect paragraphs and headings, embed images when possible, and rebuild a genuine .docx with the docx library. Warns about tables/columns; optional OCR for scanned pages.",
    category: "convert",
    icon: "FileType",
    keywords: [
      "pdf to word",
      "pdf to docx",
      "pdf to word online",
      "convert pdf to word",
      "pdf to editable word",
      "pdf to doc",
      "edit pdf in word",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "pdf-to-csv",
    name: "PDF to CSV",
    shortDescription: "Extract tables from a PDF into CSV files.",
    longDescription:
      "Detect tabular data in PDF pages, preview rows and columns, correct column splits when needed, and export one or more CSV files (ZIP for multiple tables). Scanned pages can use optional OCR.",
    category: "convert",
    icon: "Table",
    keywords: [
      "pdf to csv",
      "pdf to csv online",
      "extract table from pdf",
      "pdf table to excel",
      "pdf spreadsheet",
      "convert pdf tables",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "add-watermark-to-pdf",
    name: "Add Watermark to PDF",
    shortDescription: "Stamp text or an image watermark on your PDF pages.",
    longDescription:
      "Add a text or image watermark with font, color, size, opacity (0–100%), rotation, diagonal or corner positioning, and page selection. Applied with pdf-lib so the original page content stays intact.",
    category: "edit",
    icon: "Droplets",
    keywords: [
      "add watermark to pdf",
      "pdf watermark",
      "stamp pdf",
      "watermark pdf",
      "watermark pdf online",
      "diagonal watermark pdf",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "header-footer-pdf",
    name: "Header and Footer PDF",
    shortDescription: "Add custom headers, footers, page numbers and dates.",
    longDescription:
      "Place header and footer text on PDF pages with font size, color and alignment. Include page numbers and dates, apply to all or selected pages, and preview before downloading.",
    category: "edit",
    icon: "TextCursorInput",
    keywords: [
      "pdf header footer",
      "add header to pdf",
      "add footer to pdf",
      "pdf page numbers",
      "header and footer pdf",
      "pdf date stamp",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "edit-pdf-metadata",
    name: "Edit PDF Metadata",
    shortDescription: "View and edit PDF title, author, subject and keywords.",
    longDescription:
      "Display existing document metadata and update title, author, subject, keywords, creator and producer where supported. Save a new PDF and verify the updated Info dictionary locally in your browser.",
    category: "edit",
    icon: "Tags",
    keywords: [
      "edit pdf metadata",
      "pdf metadata",
      "pdf title author",
      "change pdf properties",
      "pdf info dictionary",
      "pdf keywords",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "add-pdf-bookmarks",
    name: "Add PDF Bookmarks",
    shortDescription: "Create, edit and organize PDF bookmarks (outlines).",
    longDescription:
      "View existing bookmarks, add new ones linked to page destinations, edit titles, delete entries and nest a simple hierarchy. Existing outlines are preserved when possible.",
    category: "edit",
    icon: "Bookmark",
    keywords: [
      "add pdf bookmarks",
      "pdf bookmarks",
      "pdf outline",
      "pdf table of contents",
      "edit pdf bookmarks",
      "pdf navigation",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "flatten-pdf",
    name: "Flatten PDF",
    shortDescription: "Flatten form fields and annotations into page content.",
    longDescription:
      "Burn supported AcroForm fields and annotations into the page so they look the same but are no longer editable. Preview the result and download a flattened PDF. Accessibility of interactive fields is reduced by design.",
    category: "security",
    icon: "Layers",
    keywords: [
      "flatten pdf",
      "flatten pdf form",
      "flatten annotations",
      "burn pdf form fields",
      "non editable pdf",
      "flatten pdf online",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "remove-pdf-annotations",
    name: "Remove PDF Annotations",
    shortDescription: "Strip comments, highlights and other annotations.",
    longDescription:
      "Detect supported PDF annotations, list their types, remove selected ones or all of them, and keep underlying page text. Unsupported annotation kinds are explained clearly.",
    category: "security",
    icon: "MessageSquareOff",
    keywords: [
      "remove pdf annotations",
      "delete pdf comments",
      "remove pdf highlights",
      "strip pdf markup",
      "clean pdf annotations",
      "pdf sticky notes",
    ],
    popular: false,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "extract-images-from-pdf",
    name: "Extract Images from PDF",
    shortDescription: "Pull embedded images out of a PDF.",
    longDescription:
      "Find embedded images in a PDF, preserve original formats when possible, show previews with dimensions and file sizes, and download individually or as a ZIP — entirely in your browser.",
    category: "advanced",
    icon: "ImageDown",
    keywords: [
      "extract images from pdf",
      "pdf extract images",
      "save images from pdf",
      "pdf image extractor",
      "pull pictures from pdf",
      "image",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
  defineTool({
    id: "extract-text-from-pdf",
    name: "Extract Text from PDF",
    shortDescription: "Copy selectable PDF text to TXT or DOCX.",
    longDescription:
      "Extract text from selectable PDFs with paragraph order preserved. Choose pages, export TXT or DOCX, and optionally run OCR on scanned pages. Processing stays on your device.",
    category: "advanced",
    icon: "FileSearch",
    keywords: [
      "extract text from pdf",
      "pdf to text",
      "pdf text extractor",
      "copy text from pdf",
      "pdf ocr text",
      "pdf to txt",
    ],
    popular: true,
    accepts: PDF_ACCEPT,
    maxFiles: 1,
  }),
];

const TOOLS_BY_SLUG: ReadonlyMap<string, ToolDefinition> = new Map(
  ALL_TOOLS.map((tool) => [tool.slug, tool]),
);

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS_BY_SLUG.get(slug);
}

export function getPopularTools(): ToolDefinition[] {
  return ALL_TOOLS.filter((tool) => tool.popular);
}

export function getToolsByCategory(category: ToolCategory): ToolDefinition[] {
  return ALL_TOOLS.filter((tool) => tool.category === category);
}

export const TOOL_CATEGORIES: readonly { id: ToolCategory; name: string; description: string }[] = [
  { id: "manage", name: "PDF Management", description: "Merge, split, compress, resize and arrange pages." },
  { id: "convert", name: "PDF Conversion", description: "Convert between PDF, images, Word and CSV." },
  { id: "edit", name: "PDF Editing", description: "Rotate, watermark, headers, metadata and bookmarks." },
  { id: "security", name: "PDF Security", description: "Flatten forms and remove annotations." },
  { id: "advanced", name: "Advanced PDF Tools", description: "Extract images and text from PDFs." },
  { id: "ai", name: "AI PDF Tools", description: "AI-assisted PDF helpers (coming soon)." },
];

export function getToolHref(slug: string): string {
  return `/${slug}`;
}

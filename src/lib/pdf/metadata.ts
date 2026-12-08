import { loadPdfLib, savePdf } from "./loadPdf";
import type { PdfInput, PdfResult } from "./types";

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate?: Date;
  modificationDate?: Date;
}

export type EditablePdfMetadata = Pick<
  PdfMetadata,
  "title" | "author" | "subject" | "keywords" | "creator" | "producer"
>;

export interface MetadataResult extends PdfResult {
  metadata: PdfMetadata;
}

export async function readMetadata(input: PdfInput): Promise<PdfMetadata> {
  const doc = await loadPdfLib(input);
  return metadataFromDocument(doc);
}

export async function updateMetadata(
  input: PdfInput,
  values: Partial<EditablePdfMetadata>,
): Promise<MetadataResult> {
  const doc = await loadPdfLib(input);
  if (values.title !== undefined) doc.setTitle(values.title);
  if (values.author !== undefined) doc.setAuthor(values.author);
  if (values.subject !== undefined) doc.setSubject(values.subject);
  if (values.keywords !== undefined) {
    doc.setKeywords(
      values.keywords
        .split(/[,\n;]/)
        .map((keyword) => keyword.trim())
        .filter(Boolean),
    );
  }
  if (values.creator !== undefined) doc.setCreator(values.creator);
  if (values.producer !== undefined) doc.setProducer(values.producer);
  doc.setModificationDate(new Date());
  const metadata = metadataFromDocument(doc);
  return { blob: await savePdf(doc), pageCount: doc.getPageCount(), metadata };
}

function metadataFromDocument(doc: Awaited<ReturnType<typeof loadPdfLib>>): PdfMetadata {
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    creationDate: safeDate(() => doc.getCreationDate()),
    modificationDate: safeDate(() => doc.getModificationDate()),
  };
}

function safeDate(read: () => Date | undefined): Date | undefined {
  try {
    const value = read();
    return value && !Number.isNaN(value.getTime()) ? value : undefined;
  } catch {
    return undefined;
  }
}

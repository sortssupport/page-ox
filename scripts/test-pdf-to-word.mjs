/**
 * PDF to Word: src/lib/pdf/pdfToWord.ts
 * Text extraction needs pdf.js in a browser, so this checks the real DOCX helpers and that the
 * docx library the tool uses produces a package the helper accepts.
 */
import { createRequire } from "node:module";
import JSZip from "jszip";
import { isDocxBytes, PDF_TO_WORD_LIMITATIONS } from "../src/lib/pdf/pdfToWord.ts";
import { assert, runTests, save } from "./test-helpers.mjs";

const { Document, Packer, Paragraph, HeadingLevel } = createRequire(import.meta.url)("docx");

await runTests("pdf-to-word", {
  "isDocxBytes recognises ZIP packages only": () => {
    assert.ok(isDocxBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04])));
    assert.ok(!isDocxBytes(new TextEncoder().encode("%PDF-1.7")));
    assert.ok(!isDocxBytes(new Uint8Array([0x50])));
  },
  "a docx built with the docx package is a valid OOXML document": async () => {
    const doc = new Document({
      sections: [{ children: [new Paragraph({ text: "Heading", heading: HeadingLevel.HEADING_1 }), new Paragraph("Body")] }],
    });
    const bytes = new Uint8Array(await Packer.toBuffer(doc));
    assert.ok(isDocxBytes(bytes));
    const zip = await JSZip.loadAsync(bytes);
    assert.ok(zip.file("word/document.xml"), "word/document.xml present");
    assert.match(await zip.file("word/document.xml").async("string"), /Heading/);
    save("pdf-to-word", "sample.docx", bytes);
  },
  "documents its limitations": () => {
    assert.ok(PDF_TO_WORD_LIMITATIONS.length > 0);
  },
});

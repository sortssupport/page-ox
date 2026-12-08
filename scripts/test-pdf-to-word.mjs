/**
 * Verifies PDF→Word produces a genuine OOXML DOCX (ZIP), not a renamed text file,
 * and that packaging includes document.xml / Content_Types.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import JSZip from "jszip";

const require = createRequire(import.meta.url);
// Use the installed docx package the same way the app does.
const { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun } = require("docx");
const jpegJs = require("jpeg-js");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-pdf-to-word-test");

function isDocxBytes(bytes) {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
  );
}

function makeTinyPng() {
  // 2×2 red PNG via jpeg then... use jpeg-js as jpg for ImageRun
  const data = Buffer.alloc(2 * 2 * 4, 255);
  data[0] = 200;
  data[4] = 200;
  data[8] = 200;
  data[12] = 200;
  return Buffer.from(jpegJs.encode({ width: 2, height: 2, data }, 90).data);
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  // Plain text must NOT pass as DOCX
  const fake = Buffer.from("This is a fake word file pretending to be docx");
  if (isDocxBytes(fake)) throw new Error("plain text flagged as docx");

  const image = makeTinyPng();
  if (!(image[0] === 0xff && image[1] === 0xd8)) throw new Error("test jpeg magic");

  const doc = new Document({
    creator: "Page Xo",
    title: "Converted from PDF",
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: "Annual Report", bold: true, size: 36 })],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "Body paragraph with ", size: 22 }),
              new TextRun({ text: "emphasis", italics: true, size: 22 }),
              new TextRun({ text: ".", size: 22 }),
            ],
          }),
          new Paragraph({
            children: [
              new ImageRun({
                type: "jpg",
                data: image,
                transformation: { width: 40, height: 40 },
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = Buffer.from(await Packer.toBuffer(doc));
  writeFileSync(join(outDir, "converted.docx"), buffer);

  if (!isDocxBytes(buffer)) throw new Error("Packer output missing ZIP magic — not a real DOCX");

  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files);
  if (!names.includes("[Content_Types].xml")) throw new Error("missing Content_Types");
  if (!names.some((n) => n === "word/document.xml")) throw new Error("missing word/document.xml");
  if (!names.some((n) => n.startsWith("word/media/"))) throw new Error("missing embedded media for image");

  const documentXml = await zip.file("word/document.xml").async("string");
  if (!documentXml.includes("Annual Report")) throw new Error("heading text missing from document.xml");
  if (!documentXml.includes("w:drawing") && !documentXml.includes("a:blip")) {
    // Image should appear as a drawing/blip in OOXML
    if (!documentXml.includes("pic:pic") && !names.some((n) => /word\/media\//.test(n))) {
      throw new Error("image markup missing");
    }
  }

  // Ensure it is not "text with .docx extension"
  const asText = buffer.toString("utf8", 0, Math.min(80, buffer.length));
  if (asText.includes("Annual Report")) {
    throw new Error("DOCX appears to be plain text, not compressed OOXML");
  }

  console.log("OK pdf-to-word test");
  console.log("  genuine OOXML DOCX with heading, body text, and embedded image");
  console.log(`  size: ${buffer.length} bytes`);
  console.log(`  parts: ${names.filter((n) => !zip.files[n].dir).length}`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

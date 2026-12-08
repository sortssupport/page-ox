/**
 * Integration test for genuine PDF splitting (mirrors src/lib/pdf/split.ts).
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import JSZip from "jszip";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-split-test");

function parsePageRanges(input, pageCount) {
  const text = input.trim().toLowerCase();
  if (!text) throw new Error("Enter at least one page number or range.");
  const seen = new Set();
  const result = [];
  const push = (z) => {
    if (!seen.has(z)) {
      seen.add(z);
      result.push(z);
    }
  };
  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const dash = part.indexOf("-");
    if (dash === -1) {
      const n = Number(part);
      if (!Number.isInteger(n) || n < 1 || n > pageCount) throw new Error(`Page ${part} out of range`);
      push(n - 1);
      continue;
    }
    const start = part.slice(0, dash) === "" ? 1 : Number(part.slice(0, dash));
    const end = part.slice(dash + 1) === "" ? pageCount : Number(part.slice(dash + 1));
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > pageCount || start > end) {
      throw new Error(`Invalid range ${part}`);
    }
    for (let n = start; n <= end; n++) push(n - 1);
  }
  return result;
}

async function makeSource(pages) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Source page ${i}`, { x: 72, y: 720, size: 28, font, color: rgb(0.1, 0.2, 0.45) });
  }
  return Buffer.from(await doc.save());
}

async function splitPdf(bytes, options) {
  const source = await PDFDocument.load(bytes);
  const pageCount = source.getPageCount();
  let groups;
  switch (options.mode) {
    case "single":
      groups = source.getPageIndices().map((i) => [i]);
      break;
    case "every": {
      const n = options.everyN;
      groups = [];
      for (let start = 0; start < pageCount; start += n) {
        groups.push(source.getPageIndices().slice(start, start + n));
      }
      break;
    }
    case "ranges":
      groups = options.ranges.map((r) => parsePageRanges(r, pageCount));
      break;
    case "pages":
      groups = options.group ? [options.pages] : options.pages.map((i) => [i]);
      break;
    default:
      throw new Error("Unknown mode");
  }

  const parts = [];
  for (let g = 0; g < groups.length; g++) {
    const indexes = groups[g];
    const out = await PDFDocument.create();
    const copied = await out.copyPages(source, indexes);
    for (const p of copied) out.addPage(p);
    const pdfBytes = Buffer.from(await out.save());
    parts.push({
      filename: `part_${g + 1}.pdf`,
      bytes: pdfBytes,
      pageCount: out.getPageCount(),
      indexes,
    });
  }
  return parts;
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const source = await makeSource(6);
  writeFileSync(join(outDir, "source.pdf"), source);

  // 1) Every page → 6 files of 1 page
  const singles = await splitPdf(source, { mode: "single" });
  if (singles.length !== 6 || singles.some((p) => p.pageCount !== 1)) {
    throw new Error(`single mode failed: got ${singles.length} parts`);
  }
  for (const part of singles) {
    if (!part.bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("invalid PDF header");
    writeFileSync(join(outDir, part.filename.replace("part", "single")), part.bytes);
  }

  // 2) Custom ranges 1-2, 3-5, 6
  const ranged = await splitPdf(source, { mode: "ranges", ranges: ["1-2", "3-5", "6"] });
  if (ranged.length !== 3) throw new Error(`ranges count ${ranged.length}`);
  if (ranged[0].pageCount !== 2 || ranged[1].pageCount !== 3 || ranged[2].pageCount !== 1) {
    throw new Error(`range page counts wrong: ${ranged.map((p) => p.pageCount)}`);
  }

  // 3) Every 2 pages → 3 files
  const every = await splitPdf(source, { mode: "every", everyN: 2 });
  if (every.length !== 3 || every.some((p) => p.pageCount !== 2)) {
    throw new Error(`every mode failed: ${every.map((p) => p.pageCount)}`);
  }

  // 4) Selected pages 1,3,5 as separate
  const selected = await splitPdf(source, { mode: "pages", pages: [0, 2, 4], group: false });
  if (selected.length !== 3 || selected.some((p) => p.pageCount !== 1)) {
    throw new Error("selected separate failed");
  }

  // 5) Selected grouped
  const grouped = await splitPdf(source, { mode: "pages", pages: [0, 2, 4], group: true });
  if (grouped.length !== 1 || grouped[0].pageCount !== 3) throw new Error("selected grouped failed");

  // 6) Invalid range
  let threw = false;
  try {
    await splitPdf(source, { mode: "ranges", ranges: ["99-100"] });
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected invalid range to throw");

  // 7) ZIP of singles
  const zip = new JSZip();
  for (const part of singles) zip.file(part.filename, part.bytes);
  const zipBytes = await zip.generateAsync({ type: "nodebuffer" });
  writeFileSync(join(outDir, "split.zip"), zipBytes);
  const reopened = await JSZip.loadAsync(zipBytes);
  const names = Object.keys(reopened.files);
  if (names.length !== 6) throw new Error(`zip entries ${names.length}`);

  // Verify a ranged file reloads
  const loaded = await PDFDocument.load(ranged[1].bytes);
  if (loaded.getPageCount() !== 3) throw new Error("reloaded range PDF page count wrong");

  console.log("OK split-pdf test");
  console.log(`  single: ${singles.length} files`);
  console.log(`  ranges: ${ranged.map((p) => p.pageCount).join("+")} pages`);
  console.log(`  every-2: ${every.length} files`);
  console.log(`  selected: ${selected.length} separate + ${grouped[0].pageCount} grouped`);
  console.log(`  zip entries: ${names.length}`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exit(1);
});

/**
 * Verifies deletePages removes only selected pages and preserves remaining order/content size.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-delete-test");

async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const widths = [400, 420, 440, 460, 480];
  for (let i = 0; i < 5; i++) {
    const page = doc.addPage([widths[i], 600]);
    page.drawText(`KEEP_OR_DROP_${i + 1}`, {
      x: 40,
      y: 520,
      size: 18,
      font,
      color: rgb(0.1, 0.2, 0.4),
    });
  }
  return Buffer.from(await doc.save());
}

async function deletePages(bytes, pagesToDelete) {
  const source = await PDFDocument.load(bytes);
  const total = source.getPageCount();
  const toDelete = new Set(pagesToDelete);
  if (toDelete.size === 0) throw new Error("Select at least one page to delete.");
  if (toDelete.size >= total) throw new Error("You can't delete every page — at least one page must remain.");

  for (const index of toDelete) {
    if (!Number.isInteger(index) || index < 0 || index >= total) {
      throw new RangeError(`Page ${index + 1} out of range`);
    }
  }

  const remainingIndexes = source.getPageIndices().filter((i) => !toDelete.has(i));
  const out = await PDFDocument.create();
  const copied = await out.copyPages(source, remainingIndexes);
  for (const page of copied) out.addPage(page);

  return {
    bytes: Buffer.from(await out.save()),
    pageCount: out.getPageCount(),
    remainingIndexes,
    deletedIndexes: [...toDelete].sort((a, b) => a - b),
    widths: out.getPageIndices().map((i) => out.getPage(i).getSize().width),
  };
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const source = await makeSource();
  writeFileSync(join(outDir, "source.pdf"), source);
  const src = await PDFDocument.load(source);
  const srcWidths = src.getPageIndices().map((i) => src.getPage(i).getSize().width);

  // Delete pages 2 and 4 (indexes 1 and 3) → keep 1,3,5 (widths 400,440,480)
  const result = await deletePages(source, [1, 3]);
  if (result.pageCount !== 3) throw new Error(`expected 3 pages, got ${result.pageCount}`);
  if (result.remainingIndexes.join(",") !== "0,2,4") {
    throw new Error(`remaining indexes ${result.remainingIndexes}`);
  }
  if (result.deletedIndexes.join(",") !== "1,3") {
    throw new Error(`deleted indexes ${result.deletedIndexes}`);
  }
  if (result.widths.join(",") !== [srcWidths[0], srcWidths[2], srcWidths[4]].join(",")) {
    throw new Error(`order/size mismatch: ${result.widths} vs expected`);
  }
  writeFileSync(join(outDir, "deleted-2-4.pdf"), result.bytes);

  // Reload and confirm
  const reloaded = await PDFDocument.load(result.bytes);
  if (reloaded.getPageCount() !== 3) throw new Error("reload page count");
  const reloadWidths = reloaded.getPageIndices().map((i) => reloaded.getPage(i).getSize().width);
  if (reloadWidths.join(",") !== "400,440,480") throw new Error(`reload widths ${reloadWidths}`);

  // Prevent deleting all
  let threw = false;
  try {
    await deletePages(source, [0, 1, 2, 3, 4]);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected delete-all to throw");

  // Empty selection
  threw = false;
  try {
    await deletePages(source, []);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected empty delete to throw");

  // Invalid page
  threw = false;
  try {
    await deletePages(source, [99]);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected OOR to throw");

  if (!result.bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("bad header");

  console.log("OK delete-pdf-pages test");
  console.log(`  deleted: ${result.deletedIndexes.map((i) => i + 1).join(",")}`);
  console.log(`  remaining: ${result.remainingIndexes.map((i) => i + 1).join(",")}`);
  console.log(`  widths: ${result.widths.join(",")}`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exit(1);
});

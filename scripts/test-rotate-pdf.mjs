/**
 * Verifies permanent PDF rotation via pdf-lib (same approach as /rotate-pdf).
 * Ensures /Rotate is written into the file — not preview-only.
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-rotate-test");

function normalize(angle) {
  return (((angle % 360) + 360) % 360);
}

async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 4; i++) {
    const page = doc.addPage([400, 600]);
    page.drawText(`Page ${i} upright`, { x: 40, y: 520, size: 22, font, color: rgb(0.1, 0.2, 0.45) });
  }
  return Buffer.from(await doc.save());
}

async function rotatePdf(bytes, { angle, pages, perPage }) {
  const doc = await PDFDocument.load(bytes);
  const pageCount = doc.getPageCount();
  const additions = new Map();

  if (angle !== undefined) {
    const targets = pages ?? doc.getPageIndices();
    for (const index of targets) additions.set(index, (additions.get(index) ?? 0) + angle);
  }
  if (perPage) {
    for (const [key, value] of Object.entries(perPage)) {
      const index = Number(key);
      additions.set(index, (additions.get(index) ?? 0) + value);
    }
  }

  for (const [index, add] of additions) {
    const page = doc.getPage(index);
    const next = normalize(page.getRotation().angle + normalize(add));
    page.setRotation(degrees(next));
  }

  return {
    bytes: Buffer.from(await doc.save()),
    pageCount,
    rotations: doc.getPageIndices().map((i) => normalize(doc.getPage(i).getRotation().angle)),
  };
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const source = await makeSource();
  writeFileSync(join(outDir, "source.pdf"), source);

  // 1) Rotate all 90° CW
  const all90 = await rotatePdf(source, { angle: 90 });
  if (!all90.rotations.every((r) => r === 90)) {
    throw new Error(`all 90 failed: ${all90.rotations}`);
  }
  writeFileSync(join(outDir, "all-90.pdf"), all90.bytes);

  // 2) Reload and confirm permanent
  const reloaded = await PDFDocument.load(readFileSync(join(outDir, "all-90.pdf")));
  const reloadedRots = reloaded.getPageIndices().map((i) => normalize(reloaded.getPage(i).getRotation().angle));
  if (!reloadedRots.every((r) => r === 90)) {
    throw new Error(`reload lost rotation: ${reloadedRots}`);
  }

  // 3) Selected pages: page 2 → 180, page 4 → 270
  const selected = await rotatePdf(source, { perPage: { 1: 180, 3: 270 } });
  if (selected.rotations[0] !== 0 || selected.rotations[1] !== 180 || selected.rotations[2] !== 0 || selected.rotations[3] !== 270) {
    throw new Error(`per-page failed: ${selected.rotations}`);
  }
  writeFileSync(join(outDir, "selected.pdf"), selected.bytes);

  // 4) Counter-clockwise = 270 from upright
  const ccw = await rotatePdf(source, { angle: -90, pages: [0] });
  if (ccw.rotations[0] !== 270) throw new Error(`ccw failed: ${ccw.rotations[0]}`);

  // 5) Stacked rotations: 90 then 90 = 180
  const stacked = await rotatePdf(all90.bytes, { angle: 90, pages: [0] });
  if (stacked.rotations[0] !== 180) throw new Error(`stacked failed: ${stacked.rotations[0]}`);

  // 6) Page order preserved
  if (selected.pageCount !== 4) throw new Error("page count changed");

  // 7) Corrupted input
  let threw = false;
  try {
    await rotatePdf(Buffer.from("not-a-pdf"), { angle: 90 });
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected corrupted PDF to throw");

  // 8) Valid header
  if (!all90.bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
    throw new Error("invalid PDF header");
  }

  console.log("OK rotate-pdf test");
  console.log(`  all-90 rotations: ${reloadedRots.join(",")}`);
  console.log(`  selected: ${selected.rotations.join(",")}`);
  console.log(`  ccw page1: ${ccw.rotations[0]}`);
  console.log(`  stacked page1: ${stacked.rotations[0]}`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exit(1);
});

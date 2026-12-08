/**
 * Verifies reorderPages output follows the selected order and preserves size/rotation.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-reorder-test");

function moveItem(items, from, to) {
  const next = items.slice();
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const specs = [
    { w: 400, h: 600, rot: 0 },
    { w: 500, h: 700, rot: 0 },
    { w: 600, h: 400, rot: 90 },
    { w: 420, h: 620, rot: 0 },
  ];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const page = doc.addPage([s.w, s.h]);
    if (s.rot) page.setRotation(degrees(s.rot));
    page.drawText(`PAGE_${i + 1}`, { x: 40, y: Math.min(s.h, 400) - 60, size: 22, font, color: rgb(0.1, 0.2, 0.45) });
  }
  return { bytes: Buffer.from(await doc.save()), specs };
}

async function reorderPages(bytes, order) {
  const source = await PDFDocument.load(bytes);
  const pageCount = source.getPageCount();
  if (order.length !== pageCount) throw new Error("order must be a full permutation");
  const seen = new Set();
  for (const i of order) {
    if (!Number.isInteger(i) || i < 0 || i >= pageCount || seen.has(i)) throw new Error("invalid order");
    seen.add(i);
  }
  const out = await PDFDocument.create();
  const unique = [...new Set(order)];
  const first = await out.copyPages(source, unique);
  const byIndex = new Map(unique.map((i, n) => [i, first[n]]));
  for (const index of order) out.addPage(byIndex.get(index));
  return {
    bytes: Buffer.from(await out.save()),
    pageCount: out.getPageCount(),
    meta: out.getPageIndices().map((i) => {
      const p = out.getPage(i);
      const { width, height } = p.getSize();
      return { width, height, rotation: p.getRotation().angle };
    }),
  };
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const { bytes: source, specs } = await makeSource();
  writeFileSync(join(outDir, "source.pdf"), source);

  // New order: 3,1,4,2 → indexes [2,0,3,1]
  const order = [2, 0, 3, 1];
  const result = await reorderPages(source, order);
  if (result.pageCount !== 4) throw new Error(`page count ${result.pageCount}`);

  for (let i = 0; i < order.length; i++) {
    const src = specs[order[i]];
    const got = result.meta[i];
    if (got.width !== src.w || got.height !== src.h || got.rotation !== src.rot) {
      throw new Error(`position ${i} mismatch: want ${JSON.stringify(src)} got ${JSON.stringify(got)}`);
    }
  }
  writeFileSync(join(outDir, "reordered.pdf"), result.bytes);

  // Reload confirm
  const reloaded = await PDFDocument.load(result.bytes);
  const reloadMeta = reloaded.getPageIndices().map((i) => {
    const p = reloaded.getPage(i);
    const { width, height } = p.getSize();
    return { width, height, rotation: p.getRotation().angle };
  });
  if (reloadMeta[0].width !== 600 || reloadMeta[0].rotation !== 90) {
    throw new Error(`reload first page wrong: ${JSON.stringify(reloadMeta[0])}`);
  }

  // moveItem helpers
  let seq = [0, 1, 2, 3];
  seq = moveItem(seq, 3, 0); // to start
  if (seq.join(",") !== "3,0,1,2") throw new Error(`to start ${seq}`);
  seq = moveItem(seq, 0, seq.length - 1); // to end
  if (seq.join(",") !== "0,1,2,3") throw new Error(`to end ${seq}`);

  // Invalid permutation
  let threw = false;
  try {
    await reorderPages(source, [0, 1, 1, 2]);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("expected duplicate order to throw");

  if (!result.bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("bad header");

  console.log("OK reorder-pdf-pages test");
  console.log(`  order applied: ${order.map((i) => i + 1).join(" → ")}`);
  console.log(`  first page: ${result.meta[0].width}x${result.meta[0].height} rot=${result.meta[0].rotation}`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exit(1);
});

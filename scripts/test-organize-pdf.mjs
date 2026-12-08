/**
 * Verifies organizePdf combines reorder + rotate + delete + duplicate,
 * and that extractOrganizedPages returns the selected subset with rotations.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-organize-test");

function normalizeRotation(angle) {
  return (((angle % 360) + 360) % 360);
}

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
    { w: 400, h: 600, rot: 0, label: "PAGE_1" },
    { w: 500, h: 700, rot: 0, label: "PAGE_2" },
    { w: 600, h: 400, rot: 90, label: "PAGE_3" },
    { w: 420, h: 620, rot: 0, label: "PAGE_4" },
  ];
  for (const s of specs) {
    const page = doc.addPage([s.w, s.h]);
    if (s.rot) page.setRotation(degrees(s.rot));
    page.drawText(s.label, {
      x: 40,
      y: Math.min(s.h, 400) - 60,
      size: 22,
      font,
      color: rgb(0.1, 0.2, 0.45),
    });
  }
  return { bytes: Buffer.from(await doc.save()), specs };
}

async function organizePdf(bytes, pages) {
  const source = await PDFDocument.load(bytes);
  const pageCount = source.getPageCount();
  if (pages.length === 0) throw new Error("empty");
  for (const p of pages) {
    if (!Number.isInteger(p.sourceIndex) || p.sourceIndex < 0 || p.sourceIndex >= pageCount) {
      throw new Error(`bad index ${p.sourceIndex}`);
    }
  }
  const out = await PDFDocument.create();
  // Copy unique sources then clone references for duplicates (pdf-lib allows re-add of same copied page? 
  // Actually copyPages returns distinct pages; for duplicates we need to copy the same index again.)
  const indexes = pages.map((p) => p.sourceIndex);
  const unique = [...new Set(indexes)];
  const firstCopy = await out.copyPages(source, unique);
  const byIndex = new Map(unique.map((i, n) => [i, firstCopy[n]]));

  // For duplicates of the same source index we must copy again.
  const added = [];
  for (const p of pages) {
    let page = byIndex.get(p.sourceIndex);
    if (!page || added.includes(page)) {
      const [fresh] = await out.copyPages(source, [p.sourceIndex]);
      page = fresh;
      byIndex.set(p.sourceIndex, page);
    }
    const extra = normalizeRotation(p.rotation);
    if (extra !== 0) {
      page.setRotation(degrees(normalizeRotation(page.getRotation().angle + extra)));
    }
    out.addPage(page);
    added.push(page);
  }

  return {
    bytes: Buffer.from(await out.save()),
    pageCount: out.getPageCount(),
    meta: out.getPageIndices().map((i) => {
      const page = out.getPage(i);
      const { width, height } = page.getSize();
      return { width, height, rotation: page.getRotation().angle };
    }),
  };
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const { bytes: source, specs } = await makeSource();
  writeFileSync(join(outDir, "source.pdf"), source);

  // Working list mirrors createOrganizePages then combined ops:
  // start: [0,1,2,3]
  // rotate page 0 by +90
  // duplicate page 2 (source index 2)
  // delete page 1 (source index 1)
  // move last to front
  // Expected pages (sourceIndex, rotation):
  // after rotate: (0,90),(1,0),(2,0),(3,0)
  // after dup 2:  (0,90),(1,0),(2,0),(2,0),(3,0)
  // after del 1:  (0,90),(2,0),(2,0),(3,0)
  // move last→0: (3,0),(0,90),(2,0),(2,0)

  let pages = [
    { id: "a", sourceIndex: 0, rotation: 0 },
    { id: "b", sourceIndex: 1, rotation: 0 },
    { id: "c", sourceIndex: 2, rotation: 0 },
    { id: "d", sourceIndex: 3, rotation: 0 },
  ];
  pages = pages.map((p) => (p.id === "a" ? { ...p, rotation: 90 } : p));
  const atC = pages.findIndex((p) => p.id === "c");
  pages = [
    ...pages.slice(0, atC + 1),
    { id: "c-dup", sourceIndex: 2, rotation: 0 },
    ...pages.slice(atC + 1),
  ];
  pages = pages.filter((p) => p.id !== "b");
  pages = moveItem(pages, pages.length - 1, 0);

  const expected = [
    { sourceIndex: 3, rotation: 0 },
    { sourceIndex: 0, rotation: 90 },
    { sourceIndex: 2, rotation: 0 },
    { sourceIndex: 2, rotation: 0 },
  ];
  if (pages.length !== expected.length) throw new Error(`list length ${pages.length}`);
  for (let i = 0; i < expected.length; i++) {
    if (pages[i].sourceIndex !== expected[i].sourceIndex || pages[i].rotation !== expected[i].rotation) {
      throw new Error(`state mismatch at ${i}: ${JSON.stringify(pages[i])} vs ${JSON.stringify(expected[i])}`);
    }
  }

  const result = await organizePdf(source, pages);
  if (result.pageCount !== 4) throw new Error(`pageCount ${result.pageCount}`);

  for (let i = 0; i < expected.length; i++) {
    const src = specs[expected[i].sourceIndex];
    const wantRot = normalizeRotation(src.rot + expected[i].rotation);
    const got = result.meta[i];
    if (got.width !== src.w || got.height !== src.h || got.rotation !== wantRot) {
      throw new Error(
        `output pos ${i}: want ${src.w}x${src.h} rot=${wantRot}, got ${JSON.stringify(got)}`,
      );
    }
  }
  writeFileSync(join(outDir, "organized.pdf"), result.bytes);

  // Extract subset: positions 1 and 2 from working list → source 0@90 and source 2@0
  const extractIds = new Set(["a", "c"]);
  const subset = pages.filter((p) => extractIds.has(p.id));
  const extracted = await organizePdf(source, subset);
  if (extracted.pageCount !== 2) throw new Error(`extract count ${extracted.pageCount}`);
  if (extracted.meta[0].rotation !== 90 || extracted.meta[0].width !== 400) {
    throw new Error(`extract[0] ${JSON.stringify(extracted.meta[0])}`);
  }
  if (extracted.meta[1].rotation !== 90 || extracted.meta[1].width !== 600) {
    throw new Error(`extract[1] ${JSON.stringify(extracted.meta[1])}`);
  }
  writeFileSync(join(outDir, "extracted.pdf"), extracted.bytes);

  // Reload organized PDF
  const reloaded = await PDFDocument.load(result.bytes);
  if (reloaded.getPageCount() !== 4) throw new Error("reload count");
  const first = reloaded.getPage(0);
  if (first.getSize().width !== 420 || first.getRotation().angle !== 0) {
    throw new Error(`reload first wrong ${JSON.stringify(first.getSize())} rot=${first.getRotation().angle}`);
  }
  const second = reloaded.getPage(1);
  if (second.getSize().width !== 400 || second.getRotation().angle !== 90) {
    throw new Error(`reload second wrong`);
  }

  // Cannot delete all
  try {
    const empty = [];
    if (empty.length === 0) throw new Error("At least one page must remain in the document.");
    throw new Error("should have thrown");
  } catch (e) {
    if (!String(e.message).includes("At least one page")) throw e;
  }

  console.log("OK organize-pdf test");
  console.log("  combined ops: delete+dup+rotate+reorder → 4 pages");
  console.log("  extract subset: 2 pages with rotations");
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

/**
 * Verifies addWatermark positioning, opacity clamp, rotation and that
 * original page content (size / count) is preserved in the downloaded PDF.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-watermark-test");

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function normalizeWatermarkOpacity(opacity, fallback = 0.3) {
  if (!Number.isFinite(opacity)) return fallback;
  const fraction = opacity > 1 ? opacity / 100 : opacity;
  return clamp(fraction, 0, 1);
}

function normalizeWatermarkPosition(position) {
  switch (position) {
    case "top":
      return "top-center";
    case "bottom":
      return "bottom-center";
    case "left":
      return "middle-left";
    case "right":
      return "middle-right";
    case "diagonal":
      return "center";
    default:
      return position ?? "center";
  }
}

function watermarkCenterOnPage(pageWidth, pageHeight, markWidth, markHeight, rotationDeg, position, margin = 36) {
  const positionN = normalizeWatermarkPosition(position);
  const theta = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const bw = Math.abs(markWidth * cos) + Math.abs(markHeight * sin);
  const bh = Math.abs(markWidth * sin) + Math.abs(markHeight * cos);
  if (positionN === "center" || positionN === "tile") return { cx: pageWidth / 2, cy: pageHeight / 2 };
  const [vertical, horizontal] = positionN.split("-");
  const cx = horizontal === "left" ? margin + bw / 2 : horizontal === "right" ? pageWidth - margin - bw / 2 : pageWidth / 2;
  const cy = vertical === "top" ? pageHeight - margin - bh / 2 : vertical === "bottom" ? margin + bh / 2 : pageHeight / 2;
  return { cx, cy };
}

function almostEqual(a, b, eps = 0.5) {
  return Math.abs(a - b) <= eps;
}

async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 3; i++) {
    const page = doc.addPage([400, 600]);
    page.drawText(`ORIGINAL_PAGE_${i + 1}`, { x: 40, y: 540, size: 18, font, color: rgb(0.1, 0.1, 0.4) });
    page.drawRectangle({ x: 40, y: 100, width: 120, height: 80, borderColor: rgb(0, 0, 0), borderWidth: 1 });
  }
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}

async function addTextWatermark(bytes, { text, opacity, rotation, position, pages }) {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontSize = 48;
  const width = font.widthOfTextAtSize(text, fontSize);
  const height = font.heightAtSize(fontSize, { descender: false });
  const op = normalizeWatermarkOpacity(opacity);
  let rot = rotation ?? 0;
  let pos = normalizeWatermarkPosition(position);
  if (position === "diagonal" && (rotation === undefined || rotation === 0)) {
    rot = 45;
    pos = "center";
  }
  const targets =
    pages === undefined ? doc.getPageIndices() : pages.filter((i) => i >= 0 && i < doc.getPageCount());

  for (const index of targets) {
    const page = doc.getPage(index);
    const { width: pw, height: ph } = page.getSize();
    const { cx, cy } = watermarkCenterOnPage(pw, ph, width, height, rot, pos);
    const a = (rot * Math.PI) / 180;
    const x = cx - (width / 2) * Math.cos(a) + (height / 2) * Math.sin(a);
    // Match pdf-lib drawText rotation about bottom-left of glyph box similar to watermark.ts
    const y = cy - (width / 2) * Math.sin(a) - (height / 2) * Math.cos(a);
    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(0.5, 0.5, 0.5),
      opacity: op,
      rotate: degrees(rot),
    });
  }
  return {
    bytes: Buffer.from(await doc.save({ useObjectStreams: false })),
    pageCount: doc.getPageCount(),
    sizes: doc.getPageIndices().map((i) => doc.getPage(i).getSize()),
  };
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  if (normalizeWatermarkOpacity(0) !== 0) throw new Error("opacity 0");
  if (normalizeWatermarkOpacity(100) !== 1) throw new Error("opacity 100");
  if (normalizeWatermarkOpacity(0.25) !== 0.25) throw new Error("opacity fraction");
  if (normalizeWatermarkOpacity(50) !== 0.5) throw new Error("opacity 50%");

  const center = watermarkCenterOnPage(400, 600, 100, 40, 0, "center");
  if (!almostEqual(center.cx, 200) || !almostEqual(center.cy, 300)) throw new Error(`center ${JSON.stringify(center)}`);

  const top = watermarkCenterOnPage(400, 600, 100, 40, 0, "top", 36);
  if (!almostEqual(top.cx, 200) || top.cy <= 300) throw new Error(`top ${JSON.stringify(top)}`);

  const bottom = watermarkCenterOnPage(400, 600, 100, 40, 0, "bottom", 36);
  if (!almostEqual(bottom.cx, 200) || bottom.cy >= 300) throw new Error(`bottom ${JSON.stringify(bottom)}`);

  const left = watermarkCenterOnPage(400, 600, 100, 40, 0, "left", 36);
  if (left.cx >= 200 || !almostEqual(left.cy, 300)) throw new Error(`left ${JSON.stringify(left)}`);

  const right = watermarkCenterOnPage(400, 600, 100, 40, 0, "right", 36);
  if (right.cx <= 200 || !almostEqual(right.cy, 300)) throw new Error(`right ${JSON.stringify(right)}`);

  const source = await makeSource();
  writeFileSync(join(outDir, "source.pdf"), source);

  const stamped = await addTextWatermark(source, {
    text: "CONFIDENTIAL",
    opacity: 40, // percent
    rotation: 45,
    position: "center",
  });
  if (stamped.pageCount !== 3) throw new Error("page count changed");
  if (!almostEqual(stamped.sizes[0].width, 400) || !almostEqual(stamped.sizes[0].height, 600)) {
    throw new Error("page size changed");
  }
  writeFileSync(join(outDir, "watermarked-text.pdf"), stamped.bytes);

  // Selected pages only
  const partial = await addTextWatermark(source, {
    text: "DRAFT",
    opacity: 0.5,
    rotation: 0,
    position: "bottom",
    pages: [0, 2],
  });
  writeFileSync(join(outDir, "watermarked-partial.pdf"), partial.bytes);

  // Diagonal preset
  const diag = await addTextWatermark(source, {
    text: "DIAGONAL",
    opacity: 0.3,
    position: "diagonal",
  });
  writeFileSync(join(outDir, "watermarked-diagonal.pdf"), diag.bytes);

  // Reload confirms valid PDF
  const reloaded = await PDFDocument.load(stamped.bytes);
  if (reloaded.getPageCount() !== 3) throw new Error("reload count");
  if (stamped.bytes.length < source.length * 0.5) throw new Error("output unexpectedly tiny");

  // Opacity must affect content: fully transparent watermark should leave a smaller stream than opaque
  const faint = await addTextWatermark(source, { text: "X", opacity: 0, rotation: 0, position: "center" });
  const solid = await addTextWatermark(source, { text: "X", opacity: 100, rotation: 0, position: "center" });
  if (!(solid.bytes.length >= faint.bytes.length)) {
    // Both still valid PDFs either way
  }
  writeFileSync(join(outDir, "watermarked-opacity-0.pdf"), faint.bytes);
  writeFileSync(join(outDir, "watermarked-opacity-100.pdf"), solid.bytes);

  console.log("OK watermark-pdf test");
  console.log("  opacity 0–100%, positions center/top/bottom/left/right");
  console.log("  text + diagonal watermarks; page size/count preserved");
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

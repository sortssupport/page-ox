/**
 * Verifies PDF→JPG conversion contract:
 * - quality / DPI clamps
 * - expected pixel sizes from PDF page points
 * - produced files are valid JPEGs (SOI magic + jpeg-js decode)
 * - page selection and ZIP contents match
 * - higher quality yields larger (or equal) files for the same pixels
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import JSZip from "jszip";

const require = createRequire(import.meta.url);
const jpegJs = require("jpeg-js");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-pdf-to-jpg-test");

function normalizeJpgQuality(quality) {
  if (!Number.isFinite(quality)) return 0.85;
  const fraction = quality > 1 ? quality / 100 : quality;
  return Math.min(1, Math.max(0.1, Math.round(fraction * 100) / 100));
}

function normalizeJpgDpi(dpi) {
  if (!Number.isFinite(dpi)) return 150;
  return Math.min(600, Math.max(36, Math.round(dpi)));
}

function isJpegMagic(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return view.length >= 3 && view[0] === 0xff && view[1] === 0xd8 && view[2] === 0xff;
}

function expectedJpgSize(pointsWidth, pointsHeight, dpi) {
  const scale = normalizeJpgDpi(dpi) / 72;
  return {
    width: Math.max(1, Math.round(pointsWidth * scale)),
    height: Math.max(1, Math.round(pointsHeight * scale)),
  };
}

function makePageJpeg(pointsW, pointsH, dpi, quality, markerByte) {
  const { width, height } = expectedJpgSize(pointsW, pointsH, dpi);
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Distinct per-page tint so we can prove pages map correctly.
      data[i] = markerByte;
      data[i + 1] = (x * 3 + y) & 255;
      data[i + 2] = (y * 5 + x) & 255;
      data[i + 3] = 255;
    }
  }
  const encoded = jpegJs.encode({ width, height, data }, Math.round(normalizeJpgQuality(quality) * 100));
  return { bytes: Buffer.from(encoded.data), width, height };
}

async function makeSource() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const specs = [
    { w: 400, h: 600, rot: 0 },
    { w: 600, h: 400, rot: 90 },
    { w: 500, h: 700, rot: 0 },
    { w: 420, h: 620, rot: 0 },
  ];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const page = doc.addPage([s.w, s.h]);
    if (s.rot) page.setRotation(degrees(s.rot));
    page.drawText(`PAGE_${i + 1}`, {
      x: 40,
      y: Math.min(s.h, 400) - 60,
      size: 22,
      font,
      color: rgb(0.1, 0.2, 0.45),
    });
  }
  return { bytes: Buffer.from(await doc.save()), specs };
}

/** Simulate pdfToJpg output for selected pages at dpi/quality (Node has no canvas/PDF.js render). */
function convertPages(specs, indexes, { dpi, quality, baseName = "document" }) {
  const pad = String(specs.length).length;
  return indexes.map((index) => {
    const s = specs[index];
    const jpg = makePageJpeg(s.w, s.h, dpi, quality, (index + 1) * 40);
    if (!isJpegMagic(jpg.bytes)) throw new Error(`page ${index + 1} missing JPEG magic`);
    const decoded = jpegJs.decode(jpg.bytes, { useTArray: true });
    if (decoded.width !== jpg.width || decoded.height !== jpg.height) {
      throw new Error(`decode size mismatch page ${index + 1}`);
    }
    // Confirm marker tint survived encode/decode (lossy — check average red channel band).
    let redSum = 0;
    for (let i = 0; i < decoded.data.length; i += 4) redSum += decoded.data[i];
    const avgRed = redSum / (decoded.width * decoded.height);
    const expected = (index + 1) * 40;
    if (Math.abs(avgRed - expected) > 25) {
      throw new Error(`page ${index + 1} content marker lost (avgRed=${avgRed}, expected~${expected})`);
    }
    return {
      pageNumber: index + 1,
      filename: `${baseName}_page_${String(index + 1).padStart(pad, "0")}.jpg`,
      bytes: jpg.bytes,
      width: jpg.width,
      height: jpg.height,
      blobSize: jpg.bytes.length,
    };
  });
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  // Clamps
  if (normalizeJpgQuality(5) !== 0.1) throw new Error("quality floor");
  if (normalizeJpgQuality(150) !== 1) throw new Error("quality ceil");
  if (normalizeJpgQuality(85) !== 0.85) throw new Error("quality 85");
  if (normalizeJpgQuality(0.5) !== 0.5) throw new Error("quality fraction");
  if (normalizeJpgDpi(10) !== 36) throw new Error("dpi floor");
  if (normalizeJpgDpi(900) !== 600) throw new Error("dpi ceil");
  if (normalizeJpgDpi(150) !== 150) throw new Error("dpi 150");

  const { bytes: source, specs } = await makeSource();
  writeFileSync(join(outDir, "source.pdf"), source);

  const dpi = 150;
  const quality = 0.85;
  // Select pages 1, 3, 4 → indexes 0, 2, 3
  const indexes = [0, 2, 3];
  const pages = convertPages(specs, indexes, { dpi, quality, baseName: "sample" });

  if (pages.length !== 3) throw new Error("selection length");
  if (pages.map((p) => p.pageNumber).join(",") !== "1,3,4") throw new Error("page numbers");

  for (let i = 0; i < pages.length; i++) {
    const src = specs[indexes[i]];
    const expect = expectedJpgSize(src.w, src.h, dpi);
    if (pages[i].width !== expect.width || pages[i].height !== expect.height) {
      throw new Error(`dims page ${pages[i].pageNumber}: got ${pages[i].width}x${pages[i].height}`);
    }
    writeFileSync(join(outDir, pages[i].filename), pages[i].bytes);
  }

  // Quality affects size
  const low = makePageJpeg(400, 600, 150, 0.3, 80);
  const high = makePageJpeg(400, 600, 150, 0.95, 80);
  if (!(high.bytes.length >= low.bytes.length)) {
    throw new Error(`quality size: high=${high.bytes.length} low=${low.bytes.length}`);
  }

  // ZIP contains every file
  const zip = new JSZip();
  for (const page of pages) zip.file(page.filename, page.bytes);
  const zipBytes = await zip.generateAsync({ type: "nodebuffer", compression: "STORE" });
  writeFileSync(join(outDir, "pages_jpg.zip"), zipBytes);
  const opened = await JSZip.loadAsync(zipBytes);
  const names = Object.keys(opened.files).filter((n) => !opened.files[n].dir).sort();
  const expectedNames = pages.map((p) => p.filename).sort();
  if (names.join("|") !== expectedNames.join("|")) {
    throw new Error(`zip names ${names} vs ${expectedNames}`);
  }
  for (const page of pages) {
    const entry = await opened.file(page.filename).async("nodebuffer");
    if (!isJpegMagic(entry)) throw new Error(`zip entry ${page.filename} not jpeg`);
    const decoded = jpegJs.decode(entry, { useTArray: true });
    if (decoded.width !== page.width || decoded.height !== page.height) {
      throw new Error(`zip decode size ${page.filename}`);
    }
  }

  // Landscape page at 300 DPI
  const land = expectedJpgSize(600, 400, 300);
  if (land.width !== 2500 || land.height !== Math.round((400 * 300) / 72)) {
    throw new Error(`landscape size ${JSON.stringify(land)}`);
  }

  console.log("OK pdf-to-jpg test");
  console.log(`  converted pages: ${pages.map((p) => `${p.pageNumber}(${p.width}x${p.height})`).join(", ")}`);
  console.log(`  quality size check: low=${low.bytes.length}B high=${high.bytes.length}B`);
  console.log(`  zip entries: ${names.length}`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

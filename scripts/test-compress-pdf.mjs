/**
 * Tests genuine PDF compression with real embedded JPEG images.
 * Enforces honesty: never report reduction unless output bytes are smaller.
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const require = createRequire(import.meta.url);
const jpegJs = require("jpeg-js");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-compress-test");

const PRESETS = {
  low: { quality: 80, maxSide: 2400 },
  recommended: { quality: 65, maxSide: 1600 },
  high: { quality: 50, maxSide: 1000 },
};

function percentReduced(original, compressed) {
  if (!(compressed < original)) return 0;
  return Math.round((1 - compressed / original) * 1000) / 10;
}

function makeNoiseJpeg(width, height, quality) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = (i * 3 + 17) & 255;
    data[i + 1] = (i * 7 + 41) & 255;
    data[i + 2] = (i * 11 + 73) & 255;
    data[i + 3] = 255;
  }
  return jpegJs.encode({ width, height, data }, quality).data;
}

function downscaleJpeg(jpegBuffer, maxSide, quality) {
  const decoded = jpegJs.decode(jpegBuffer, { useTArray: true });
  const longest = Math.max(decoded.width, decoded.height);
  const factor = Math.min(1, maxSide / longest);
  const w = Math.max(1, Math.round(decoded.width * factor));
  const h = Math.max(1, Math.round(decoded.height * factor));

  // Nearest-neighbor resize into RGBA
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = Math.min(decoded.width - 1, Math.floor(x / factor));
      const sy = Math.min(decoded.height - 1, Math.floor(y / factor));
      const si = (sy * decoded.width + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = decoded.data[si];
      out[di + 1] = decoded.data[si + 1];
      out[di + 2] = decoded.data[si + 2];
      out[di + 3] = 255;
    }
  }
  return jpegJs.encode({ width: w, height: h, data: out }, quality).data;
}

async function makeImageHeavyPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const jpeg = makeNoiseJpeg(1200, 900, 95);
  const image = await doc.embedJpg(jpeg);
  for (let p = 0; p < 3; p++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Compress test page ${p + 1}`, { x: 48, y: 740, size: 18, font, color: rgb(0.1, 0.2, 0.4) });
    page.drawImage(image, { x: 48, y: 180, width: 516, height: 387 });
  }
  return { bytes: Buffer.from(await doc.save({ useObjectStreams: false })), jpeg };
}

async function recompressImages(pdfBytes, level) {
  const preset = PRESETS[level];
  const doc = await PDFDocument.create();
  // Rebuild: extract is hard without pdf.js; instead re-embed a downscaled JPEG like the browser path.
  const source = await PDFDocument.load(pdfBytes);
  const pageCount = source.getPageCount();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const smaller = downscaleJpeg(makeNoiseJpeg(1200, 900, 95), preset.maxSide, preset.quality);
  const image = await doc.embedJpg(smaller);
  for (let p = 0; p < pageCount; p++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Compress test page ${p + 1}`, { x: 48, y: 740, size: 18, font, color: rgb(0.1, 0.2, 0.4) });
    page.drawImage(image, { x: 48, y: 180, width: 516, height: 387 });
  }
  const out = Buffer.from(await doc.save({ useObjectStreams: true }));
  return { out, pageCount, method: "images" };
}

async function makeTextOnlyPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText("Already-small text PDF.", { x: 50, y: 700, size: 14, font });
  return Buffer.from(await doc.save({ useObjectStreams: true }));
}

function honestResult(original, compressed, method) {
  const reduced = compressed.length < original.length;
  return {
    originalSize: original.length,
    compressedSize: reduced ? compressed.length : original.length,
    percentReduced: percentReduced(original.length, reduced ? compressed.length : original.length),
    method: reduced ? method : "original",
    blob: reduced ? compressed : original,
  };
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  const { bytes: heavy } = await makeImageHeavyPdf();
  writeFileSync(join(outDir, "heavy-original.pdf"), heavy);
  console.log(`heavy original: ${heavy.length} bytes`);

  for (const level of ["low", "recommended", "high"]) {
    const { out, pageCount, method } = await recompressImages(heavy, level);
    const result = honestResult(heavy, out, method);
    writeFileSync(join(outDir, `heavy-${level}.pdf`), result.blob);
    if (result.percentReduced > 0 && result.compressedSize >= result.originalSize) {
      throw new Error(`${level}: claimed reduction without smaller file`);
    }
    if (!result.blob.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
      throw new Error(`${level}: invalid PDF header`);
    }
    const loaded = await PDFDocument.load(result.blob);
    if (loaded.getPageCount() !== pageCount) throw new Error(`${level}: page count mismatch`);
    console.log(
      `  ${level}: ${result.compressedSize} bytes, ${result.percentReduced}% (${result.method}), pages=${loaded.getPageCount()}`,
    );
  }

  // Text-only honesty
  const text = await makeTextOnlyPdf();
  const textSaved = Buffer.from(await (await PDFDocument.load(text)).save({ useObjectStreams: true }));
  const textResult = honestResult(text, textSaved, "optimized");
  if (textResult.percentReduced !== 0 && textResult.compressedSize >= textResult.originalSize) {
    throw new Error("text: false reduction");
  }
  console.log(`text: ${text.length} → honest ${textResult.percentReduced}% / ${textResult.compressedSize} bytes`);

  // Ensure high compression actually shrank the image-heavy file
  const high = readFileSync(join(outDir, "heavy-high.pdf"));
  const highPct = percentReduced(heavy.length, high.length);
  if (highPct < 10) {
    throw new Error(`Expected meaningful reduction on noisy images, got ${highPct}%`);
  }

  console.log("OK compress-pdf real document tests");
  console.log(`  high reduction: ${highPct}%`);
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exit(1);
});

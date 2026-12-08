/** Compress PDF: src/lib/pdf/compress.ts */
import { createRequire } from "node:module";
import { PDFDocument } from "pdf-lib";
import { compressPdf, resolveCompressionPreset } from "../src/lib/pdf/compress.ts";
import { assert, bytesOf, assertPdfHeader, makePdf, rejects, runTests, save } from "./test-helpers.mjs";

const jpegJs = createRequire(import.meta.url)("jpeg-js");

function noiseJpeg(width, height) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 255) | 0;
  return jpegJs.encode({ data, width, height }, 95).data;
}

async function imageHeavyPdf() {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 2; i++) {
    const image = await doc.embedJpg(noiseJpeg(1200, 900));
    doc.addPage([612, 792]).drawImage(image, { x: 0, y: 0, width: 612, height: 459 });
  }
  return new Uint8Array(await doc.save({ useObjectStreams: false }));
}

await runTests("compress-pdf", {
  "presets: custom overrides apply on top of recommended": () => {
    const custom = resolveCompressionPreset("custom", { imageQuality: 0.4 });
    assert.equal(custom.imageQuality, 0.4);
    assert.ok(resolveCompressionPreset("high").imageQuality <= resolveCompressionPreset("low").imageQuality);
    assert.equal(resolveCompressionPreset("custom", { imageQuality: 5 }).imageQuality, 0.2, "clamped");
  },
  "never returns a bigger file, and reports honestly": async () => {
    const source = await makePdf(3);
    const result = await compressPdf(source, { allowRasterize: false });
    assert.ok(result.compressedSize <= result.originalSize);
    assert.ok(result.percentReduced >= 0);
    if (result.method === "original") assert.equal(result.percentReduced, 0);
    assertPdfHeader(await bytesOf(result.blob));
    assert.equal(result.pageCount, 3);
  },
  "image-heavy document: valid output, never larger": async () => {
    const source = await imageHeavyPdf();
    const result = await compressPdf(source, { level: "high", allowRasterize: false });
    const out = await bytesOf(result.blob);
    assertPdfHeader(out);
    assert.ok(result.compressedSize <= result.originalSize);
    assert.equal((await PDFDocument.load(out)).getPageCount(), 2);
    save("compress", `high-${result.method}.pdf`, out);
  },
  "rejects a non-PDF": async () => {
    await rejects(() => compressPdf(new TextEncoder().encode("not a pdf")), /pdf/i);
  },
});

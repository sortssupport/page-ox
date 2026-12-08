/**
 * PDF to JPG: src/lib/pdf/pdfToJpg.ts
 * Rendering needs a browser canvas, so this covers the real sizing / quality / packaging helpers.
 */
import { createRequire } from "node:module";
import JSZip from "jszip";
import {
  expectedJpgSize,
  isJpegMagic,
  JPG_DPI_OPTIONS,
  normalizeJpgDpi,
  normalizeJpgQuality,
  zipJpgPages,
} from "../src/lib/pdf/pdfToJpg.ts";
import { assert, bytesOf, runTests } from "./test-helpers.mjs";

const jpegJs = createRequire(import.meta.url)("jpeg-js");

await runTests("pdf-to-jpg", {
  "quality accepts 0-1 or percent and is clamped": () => {
    assert.equal(normalizeJpgQuality(85), 0.85);
    assert.equal(normalizeJpgQuality(0.6), 0.6);
    assert.equal(normalizeJpgQuality(0), 0.1);
    assert.equal(normalizeJpgQuality(Number.NaN), 0.85);
  },
  "DPI is clamped to a safe range": () => {
    assert.equal(normalizeJpgDpi(10), 36);
    assert.equal(normalizeJpgDpi(5000), 600);
    assert.equal(normalizeJpgDpi(Number.NaN), 150);
    for (const option of JPG_DPI_OPTIONS) assert.equal(normalizeJpgDpi(option.value), option.value);
  },
  "pixel size follows DPI (72 DPI = 1px per point)": () => {
    assert.deepEqual(expectedJpgSize(612, 792, 72), { width: 612, height: 792 });
    assert.deepEqual(expectedJpgSize(612, 792, 150), { width: 1275, height: 1650 });
  },
  "JPEG magic detection": () => {
    const jpg = jpegJs.encode({ data: Buffer.alloc(4 * 4 * 4, 100), width: 4, height: 4 }, 80).data;
    assert.ok(isJpegMagic(new Uint8Array(jpg)));
    assert.ok(!isJpegMagic(new TextEncoder().encode("%PDF-")));
  },
  "zips pages with their file names": async () => {
    const jpg = jpegJs.encode({ data: Buffer.alloc(4 * 4 * 4, 100), width: 4, height: 4 }, 80).data;
    const pages = [1, 2].map((n) => ({
      pageNumber: n,
      filename: `doc_page-${n}.jpg`,
      blob: new Blob([jpg], { type: "image/jpeg" }),
      width: 4,
      height: 4,
    }));
    const zip = await JSZip.loadAsync(await bytesOf(await zipJpgPages(pages)));
    assert.deepEqual(Object.keys(zip.files).sort(), ["doc_page-1.jpg", "doc_page-2.jpg"]);
  },
});

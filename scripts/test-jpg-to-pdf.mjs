/** JPG to PDF: src/lib/pdf/jpgToPdf.ts */
import { createRequire } from "node:module";
import { PDFDocument } from "pdf-lib";
import {
  computeDrawBox,
  jpgToPdf,
  normalizeFitMode,
  PAGE_SIZES_PT,
  resolvePageSize,
  sortImageFiles,
  toPoints,
} from "../src/lib/pdf/jpgToPdf.ts";
import { assert, bytesOf, rejects, runTests, save } from "./test-helpers.mjs";

const jpegJs = createRequire(import.meta.url)("jpeg-js");
const jpeg = (width, height, name) =>
  new File([jpegJs.encode({ data: Buffer.alloc(width * height * 4, 150), width, height }, 85).data], name, {
    type: "image/jpeg",
  });

const near = (a, b, eps = 0.05) => Math.abs(a - b) <= eps;

await runTests("jpg-to-pdf", {
  "unit conversion and fit modes": () => {
    assert.ok(near(toPoints(25.4, "mm"), 72));
    assert.equal(toPoints(1, "in"), 72);
    assert.equal(normalizeFitMode("fill"), "cover");
    assert.equal(normalizeFitMode(undefined), "contain");
  },
  "page size follows orientation": () => {
    const portrait = resolvePageSize({ pageSize: "a4", orientation: "auto", marginPt: 0, imageWidthPx: 300, imageHeightPx: 400 });
    assert.ok(near(portrait.pageWidth, PAGE_SIZES_PT.a4.width) && near(portrait.pageHeight, PAGE_SIZES_PT.a4.height));
    const landscape = resolvePageSize({ pageSize: "a4", orientation: "auto", marginPt: 0, imageWidthPx: 400, imageHeightPx: 300 });
    assert.ok(landscape.pageWidth > landscape.pageHeight);
    assert.throws(
      () => resolvePageSize({ pageSize: "custom", orientation: "auto", marginPt: 0, imageWidthPx: 1, imageHeightPx: 1 }),
      /custom page/i,
    );
  },
  "contain never distorts and stays inside the margins": () => {
    const box = computeDrawBox({ pageWidth: 600, pageHeight: 800, marginPt: 20, imageWidthPx: 400, imageHeightPx: 200, fit: "fit" });
    assert.ok(near(box.width / box.height, 2), "aspect ratio kept");
    assert.ok(box.x >= 20 - 1e-6 && box.width <= 560 + 1e-6);
  },
  "sorts by name naturally": () => {
    const files = [jpeg(4, 4, "img10.jpg"), jpeg(4, 4, "img2.jpg"), jpeg(4, 4, "img1.jpg")];
    assert.deepEqual(sortImageFiles(files, "name-asc").map((f) => f.name), ["img1.jpg", "img2.jpg", "img10.jpg"]);
  },
  "builds one page per image with the chosen page size": async () => {
    const result = await jpgToPdf([jpeg(120, 80, "wide.jpg"), jpeg(80, 120, "tall.jpg")], { pageSize: "a4" });
    assert.equal(result.pageCount, 2);
    const bytes = await bytesOf(result.blob);
    const doc = await PDFDocument.load(bytes);
    const [wide, tall] = doc.getPages().map((p) => p.getSize());
    assert.ok(wide.width > wide.height, "landscape page for the wide image");
    assert.ok(tall.height > tall.width, "portrait page for the tall image");
    save("jpg-to-pdf", "images.pdf", bytes);
  },
  "fit page size matches the image": async () => {
    const result = await jpgToPdf([jpeg(200, 100, "a.jpg")], { pageSize: "fit" });
    const doc = await PDFDocument.load(await bytesOf(result.blob));
    const { width, height } = doc.getPage(0).getSize();
    assert.ok(near(width, 150) && near(height, 75), `expected 150x75pt, got ${width}x${height}`);
  },
  "rejects a non-image file": async () => {
    await rejects(() => jpgToPdf([new File([new TextEncoder().encode("nope")], "x.jpg", { type: "image/jpeg" })]), /.+/);
  },
});

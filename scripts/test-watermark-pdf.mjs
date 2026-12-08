/** Add watermark: src/lib/pdf/watermark.ts */
import { createRequire } from "node:module";
import { PDFArray, PDFDocument } from "pdf-lib";
import {
  addWatermark,
  normalizeWatermarkOpacity,
  normalizeWatermarkPosition,
} from "../src/lib/pdf/watermark.ts";
import { assert, bytesOf, describePages, makePdf, rejects, runTests, save } from "./test-helpers.mjs";

const jpegJs = createRequire(import.meta.url)("jpeg-js");
const source = await makePdf(3);

/** Number of content streams per page: each stamped mark appends one. */
async function contentStreamCounts(blob) {
  const doc = await PDFDocument.load(await bytesOf(blob));
  return doc.getPages().map((page) => {
    const contents = page.node.Contents();
    return contents instanceof PDFArray ? contents.size() : contents ? 1 : 0;
  });
}

await runTests("add-watermark-to-pdf", {
  "normalizes opacity (0-1 or percent) and legacy positions": () => {
    assert.equal(normalizeWatermarkOpacity(30), 0.3);
    assert.equal(normalizeWatermarkOpacity(0.5), 0.5);
    assert.equal(normalizeWatermarkOpacity(250), 1);
    assert.equal(normalizeWatermarkOpacity(Number.NaN), 0.3);
    assert.equal(normalizeWatermarkPosition("top"), "top-center");
    assert.equal(normalizeWatermarkPosition("bottom"), "bottom-center");
  },
  "text watermark on every page keeps pages and sizes": async () => {
    const before = await contentStreamCounts(new Blob([source]));
    const result = await addWatermark(source, { type: "text", text: "CONFIDENTIAL", opacity: 30, position: "diagonal" });
    assert.equal(result.pageCount, 3);
    assert.deepEqual((await describePages(result.blob)).map((p) => p.index), [0, 1, 2]);
    const after = await contentStreamCounts(result.blob);
    after.forEach((count, i) => assert.ok(count > before[i], `page ${i + 1} should be stamped`));
    save("watermark", "text.pdf", await bytesOf(result.blob));
  },
  "only the selected pages are stamped": async () => {
    const before = await contentStreamCounts(new Blob([source]));
    const result = await addWatermark(source, { type: "text", text: "DRAFT", pages: "2" });
    const after = await contentStreamCounts(result.blob);
    assert.equal(after[0], before[0]);
    assert.ok(after[1] > before[1]);
    assert.equal(after[2], before[2]);
  },
  "image watermark (JPEG)": async () => {
    const jpg = jpegJs.encode({ data: Buffer.alloc(32 * 32 * 4, 180), width: 32, height: 32 }, 80).data;
    const result = await addWatermark(source, { type: "image", image: new Uint8Array(jpg), opacity: 50, scale: 0.3 });
    assert.equal(result.pageCount, 3);
  },
  "rejects an empty page selection": async () => {
    await rejects(() => addWatermark(source, { type: "text", text: "X", pages: [] }), /at least one page/i);
  },
});

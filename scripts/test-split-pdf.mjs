/** Split PDF: src/lib/pdf/split.ts (+ parsePageRanges in src/lib/utils.ts) */
import JSZip from "jszip";
import { splitPdf, zipSplitParts } from "../src/lib/pdf/split.ts";
import { parsePageRanges } from "../src/lib/utils.ts";
import { assert, bytesOf, makePdf, pageOrder, rejects, runTests, save } from "./test-helpers.mjs";

const source = await makePdf(6);

await runTests("split-pdf", {
  "parsePageRanges handles lists, ranges, open ends and 'last'": () => {
    assert.deepEqual(parsePageRanges("1, 3-4, 6", 6), [0, 2, 3, 5]);
    assert.deepEqual(parsePageRanges("5-", 6), [4, 5]);
    assert.deepEqual(parsePageRanges("last", 6), [5]);
    assert.deepEqual(parsePageRanges("all", 3), [0, 1, 2]);
    assert.deepEqual(parsePageRanges("2,2,2", 6), [1], "duplicates are dropped");
  },
  "parsePageRanges rejects bad input": () => {
    assert.throws(() => parsePageRanges("0", 6), /out of range/);
    assert.throws(() => parsePageRanges("7", 6), /out of range/);
    assert.throws(() => parsePageRanges("4-2", 6), /backwards/);
    assert.throws(() => parsePageRanges("abc", 6), /not a valid/);
  },
  "single mode: one file per page": async () => {
    const parts = await splitPdf(source, { mode: "single", baseName: "doc" });
    assert.equal(parts.length, 6);
    for (const [i, part] of parts.entries()) assert.deepEqual(await pageOrder(part.blob), [i]);
  },
  "ranges mode": async () => {
    const parts = await splitPdf(source, { mode: "ranges", ranges: ["1-2", "4,6"] });
    assert.deepEqual(await Promise.all(parts.map((p) => pageOrder(p.blob))), [[0, 1], [3, 5]]);
  },
  "every-N mode keeps the remainder": async () => {
    const parts = await splitPdf(source, { mode: "every", everyN: 4 });
    assert.deepEqual(await Promise.all(parts.map((p) => pageOrder(p.blob))), [[0, 1, 2, 3], [4, 5]]);
  },
  "pages mode, separate and grouped": async () => {
    const separate = await splitPdf(source, { mode: "pages", pages: [1, 4] });
    assert.deepEqual(await Promise.all(separate.map((p) => pageOrder(p.blob))), [[1], [4]]);
    const grouped = await splitPdf(source, { mode: "pages", pages: [1, 4], group: true });
    assert.deepEqual(await Promise.all(grouped.map((p) => pageOrder(p.blob))), [[1, 4]]);
  },
  "zips every part with unique names": async () => {
    const parts = await splitPdf(source, { mode: "single", baseName: "doc" });
    const zipBytes = await bytesOf(await zipSplitParts(parts));
    const zip = await JSZip.loadAsync(zipBytes);
    assert.equal(Object.keys(zip.files).length, 6);
    save("split", "parts.zip", zipBytes);
  },
  "rejects an out-of-range range": async () => {
    await rejects(() => splitPdf(source, { mode: "ranges", ranges: ["5-9"] }), /out of range/);
  },
});

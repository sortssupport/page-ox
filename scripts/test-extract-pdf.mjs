/** Extract PDF pages: src/lib/pdf/extract.ts */
import JSZip from "jszip";
import { extractPages, extractToParts, zipExtractParts } from "../src/lib/pdf/extract.ts";
import { assert, bytesOf, makePdf, pageOrder, runTests } from "./test-helpers.mjs";

const source = await makePdf(6);

await runTests("extract-pdf-pages", {
  "keeps the selection order by default": async () => {
    const result = await extractPages(source, [4, 1]);
    assert.deepEqual(await pageOrder(result.blob), [4, 1]);
  },
  "uses document order when keepSelectionOrder is false": async () => {
    const result = await extractPages(source, [4, 1, 4], { keepSelectionOrder: false });
    assert.deepEqual(await pageOrder(result.blob), [1, 4]);
  },
  "combined / separate / ranges parts": async () => {
    const combined = await extractToParts(source, { mode: "combined", pages: [0, 2, 5] });
    assert.deepEqual(await Promise.all(combined.map((p) => pageOrder(p.blob))), [[0, 2, 5]]);
    const separate = await extractToParts(source, { mode: "separate", pages: [0, 2, 5] });
    assert.deepEqual(await Promise.all(separate.map((p) => pageOrder(p.blob))), [[0], [2], [5]]);
    const ranges = await extractToParts(source, { mode: "ranges", ranges: ["1-2", "6"] });
    assert.deepEqual(await Promise.all(ranges.map((p) => pageOrder(p.blob))), [[0, 1], [5]]);
    const zip = await JSZip.loadAsync(await bytesOf(await zipExtractParts(separate)));
    assert.equal(Object.keys(zip.files).length, 3);
  },
});

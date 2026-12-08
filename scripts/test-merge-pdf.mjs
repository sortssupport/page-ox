/** Merge PDF: src/lib/pdf/merge.ts */
import { mergePdfs } from "../src/lib/pdf/merge.ts";
import { assert, bytesOf, makePdf, pageOrder, rejects, runTests, save } from "./test-helpers.mjs";

await runTests("merge-pdf", {
  "merges documents in the given order": async () => {
    const [a, b, c] = await Promise.all([makePdf(2), makePdf(3), makePdf(1)]);
    const progress = [];
    const result = await mergePdfs([a, b, c], { onProgress: (p) => progress.push(p) });
    assert.equal(result.pageCount, 6);
    assert.deepEqual(await pageOrder(result.blob), [0, 1, 0, 1, 2, 0]);
    assert.ok(progress.length > 0 && progress.at(-1) === 100, "progress should reach 100");
    save("merge", "merged.pdf", await bytesOf(result.blob));
  },
  "accepts Blob inputs": async () => {
    const a = new Blob([await makePdf(1)]);
    const b = new Blob([await makePdf(2)]);
    const result = await mergePdfs([a, b]);
    assert.equal(result.pageCount, 3);
  },
  "rejects fewer than two files": async () => {
    await rejects(() => mergePdfs([new Uint8Array()]), /at least two/i);
  },
  "rejects a file that is not a PDF": async () => {
    const valid = await makePdf(1);
    await rejects(() => mergePdfs([valid, new TextEncoder().encode("hello world")]), /pdf/i);
  },
});

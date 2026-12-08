/** Reorder PDF pages: src/lib/pdf/reorder.ts */
import { isPermutation, moveItem, reorderPages } from "../src/lib/pdf/reorder.ts";
import { assert, describePages, makePdf, rejects, runTests } from "./test-helpers.mjs";

const source = await makePdf(4, { rotations: { 0: 90 } });

await runTests("reorder-pdf-pages", {
  "moveItem and isPermutation": () => {
    assert.deepEqual(moveItem(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
    assert.ok(isPermutation([2, 0, 3, 1], 4));
    assert.ok(!isPermutation([0, 0, 1, 2], 4));
    assert.ok(!isPermutation([0, 1, 2], 4));
  },
  "applies the new order and keeps rotations": async () => {
    const result = await reorderPages(source, [2, 0, 3, 1]);
    const pages = await describePages(result.blob);
    assert.deepEqual(pages.map((p) => p.index), [2, 0, 3, 1]);
    assert.equal(pages[1].rotation, 90, "page 1 keeps its rotation");
  },
  "rejects an order that is not a permutation": async () => {
    await rejects(() => reorderPages(source, [0, 0, 1, 2]), /.+/);
  },
});

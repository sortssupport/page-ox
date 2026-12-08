/** Delete PDF pages: src/lib/pdf/deletePages.ts */
import { deletePages } from "../src/lib/pdf/deletePages.ts";
import { assert, makePdf, pageOrder, rejects, runTests } from "./test-helpers.mjs";

const source = await makePdf(5);

await runTests("delete-pdf-pages", {
  "deletes the selected pages (indexes)": async () => {
    const result = await deletePages(source, [1, 3]);
    assert.deepEqual(result.deletedIndexes, [1, 3]);
    assert.deepEqual(result.remainingIndexes, [0, 2, 4]);
    assert.deepEqual(await pageOrder(result.blob), [0, 2, 4]);
  },
  "accepts a range string": async () => {
    const result = await deletePages(source, "2-4");
    assert.deepEqual(await pageOrder(result.blob), [0, 4]);
  },
  "refuses to delete every page": async () => {
    await rejects(() => deletePages(source, "1-5"), /at least one page/i);
  },
  "refuses an empty selection": async () => {
    await rejects(() => deletePages(source, []), /at least one page/i);
  },
});

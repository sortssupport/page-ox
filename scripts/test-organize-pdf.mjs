/** Organize PDF: src/lib/pdf/organize.ts */
import {
  createOrganizePages,
  deleteOrganizePages,
  duplicateOrganizePages,
  extractOrganizedPages,
  moveOrganizePage,
  organizePdf,
  rotateOrganizePage,
} from "../src/lib/pdf/organize.ts";
import { assert, describePages, makePdf, runTests } from "./test-helpers.mjs";

const source = await makePdf(4);

await runTests("organize-pdf", {
  "delete + duplicate + rotate + reorder in one export": async () => {
    let pages = createOrganizePages(4);
    pages = deleteOrganizePages(pages, [pages[1].id]); // 0,2,3
    pages = duplicateOrganizePages(pages, [pages[0].id]); // 0,0,2,3
    pages = rotateOrganizePage(pages, pages[2].id, 90); // page 2 rotated
    pages = moveOrganizePage(pages, 3, 0); // 3,0,0,2
    const result = await organizePdf(source, pages);
    const out = await describePages(result.blob);
    assert.deepEqual(out.map((p) => p.index), [3, 0, 0, 2]);
    assert.deepEqual(out.map((p) => p.rotation), [0, 0, 0, 90]);
  },
  "cannot delete every page": () => {
    const pages = createOrganizePages(2);
    assert.throws(() => deleteOrganizePages(pages, pages.map((p) => p.id)), /at least one page/i);
  },
  "extracts a subset with its edits": async () => {
    let pages = createOrganizePages(4);
    pages = rotateOrganizePage(pages, pages[3].id, 180);
    const result = await extractOrganizedPages(source, pages, [pages[3].id, pages[1].id]);
    const out = await describePages(result.blob);
    assert.deepEqual(out.map((p) => p.index).sort(), [1, 3]);
    assert.equal(out.find((p) => p.index === 3).rotation, 180);
  },
});

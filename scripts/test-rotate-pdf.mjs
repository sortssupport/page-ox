/** Rotate PDF: src/lib/pdf/rotate.ts */
import { getPageRotations, normalizeRotation, rotatePdf } from "../src/lib/pdf/rotate.ts";
import { assert, describePages, makePdf, runTests } from "./test-helpers.mjs";

const source = await makePdf(3, { rotations: { 1: 90 } });

await runTests("rotate-pdf", {
  "normalizeRotation wraps and validates": () => {
    assert.equal(normalizeRotation(-90), 270);
    assert.equal(normalizeRotation(450), 90);
    assert.throws(() => normalizeRotation(45), /multiple of 90/);
  },
  "reads existing rotations": async () => {
    assert.deepEqual(await getPageRotations(source), [0, 90, 0]);
  },
  "rotates all pages, adding to existing rotation": async () => {
    const result = await rotatePdf(source, { angle: 90 });
    assert.deepEqual((await describePages(result.blob)).map((p) => p.rotation), [90, 180, 90]);
  },
  "counter-clockwise rotation of selected pages": async () => {
    const result = await rotatePdf(source, { angle: -90, pages: [0] });
    assert.deepEqual((await describePages(result.blob)).map((p) => p.rotation), [270, 90, 0]);
  },
  "per-page rotations keep order and size": async () => {
    const result = await rotatePdf(source, { perPage: { 0: 180, 2: 270 } });
    const pages = await describePages(result.blob);
    assert.deepEqual(pages.map((p) => p.index), [0, 1, 2]);
    assert.deepEqual(pages.map((p) => p.rotation), [180, 90, 270]);
  },
});

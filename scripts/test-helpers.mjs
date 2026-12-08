/**
 * Shared helpers for the scripts/test-*.mjs integration tests. The tests import the app's real
 * modules from src/ (see scripts/ts-resolve.mjs), so they exercise the code that ships.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

export { assert };

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Page i (0-based) of a test PDF is (400 + 10*i) pt wide, so pages can be identified after edits. */
export const widthOf = (index) => 400 + 10 * index;
export const indexOfWidth = (width) => Math.round((width - 400) / 10);

/** Build a PDF with `pages` labelled pages; `rotations` sets an initial /Rotate per page index. */
export async function makePdf(pages, { rotations = {} } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([widthOf(i), 600]);
    page.drawText(`Page ${i + 1}`, { x: 40, y: 540, size: 24, font, color: rgb(0.1, 0.2, 0.4) });
    if (rotations[i]) page.setRotation(degrees(rotations[i]));
  }
  return new Uint8Array(await doc.save());
}

export async function bytesOf(blobOrBytes) {
  if (blobOrBytes instanceof Uint8Array) return blobOrBytes;
  return new Uint8Array(await blobOrBytes.arrayBuffer());
}

export function assertPdfHeader(bytes, label = "output") {
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString("latin1"), "%PDF-", `${label} is not a PDF`);
}

/** Load a result and describe its pages as { index (original page), rotation }. */
export async function describePages(blobOrBytes) {
  const bytes = await bytesOf(blobOrBytes);
  assertPdfHeader(bytes);
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => ({
    index: indexOfWidth(page.getMediaBox().width),
    rotation: page.getRotation().angle,
  }));
}

export async function pageOrder(blobOrBytes) {
  return (await describePages(blobOrBytes)).map((p) => p.index);
}

/** Write an artifact to .tmp-<name>-test/ for manual inspection. */
export function save(name, filename, bytes) {
  const dir = join(ROOT, `.tmp-${name}-test`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, filename), bytes);
  return dir;
}

/** Run named test cases; exits non-zero when any fails. */
export async function runTests(suite, cases) {
  let failed = 0;
  for (const [name, fn] of Object.entries(cases)) {
    try {
      await fn();
      console.log(`  ok   ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`  FAIL ${name}\n       ${error?.stack ?? error}`);
    }
  }
  console.log(failed === 0 ? `OK ${suite}` : `FAILED ${suite} (${failed} failing)`);
  if (failed > 0) process.exitCode = 1;
}

/** Expect `fn` to reject with a message matching `pattern`. */
export async function rejects(fn, pattern) {
  await assert.rejects(fn, (error) => {
    assert.match(String(error?.message ?? error), pattern);
    return true;
  });
}

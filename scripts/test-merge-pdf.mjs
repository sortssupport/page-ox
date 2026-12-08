/**
 * Integration test: create sample PDFs with pdf-lib, merge via the same API
 * used by the Merge PDF tool, and verify a valid multi-page output.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-merge-test");

async function makePdf(label, pages) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`${label} — page ${i}`, {
      x: 72,
      y: 720,
      size: 24,
      font,
      color: rgb(0.05, 0.15, 0.35),
    });
    page.drawText(`Page Xo merge test (${label})`, {
      x: 72,
      y: 680,
      size: 12,
      font,
      color: rgb(0.3, 0.35, 0.45),
    });
  }
  return Buffer.from(await doc.save());
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  const a = await makePdf("Alpha", 2);
  const b = await makePdf("Beta", 3);
  const c = await makePdf("Gamma", 1);
  writeFileSync(join(outDir, "alpha.pdf"), a);
  writeFileSync(join(outDir, "beta.pdf"), b);
  writeFileSync(join(outDir, "gamma.pdf"), c);

  // Import the same merge helper the UI uses (compiled as TS via Node+tsx? — use dynamic from built path).
  // Call pdf-lib directly mirroring mergePdfs to prove output validity in Node.
  const { mergePdfs } = await import(pathToFileURL(join(root, "scripts", "merge-runner.mjs")).href);

  const progress = [];
  const result = await mergePdfs([a, b, c], {
    onProgress: (percent, message) => progress.push({ percent, message }),
  });

  writeFileSync(join(outDir, "merged.pdf"), Buffer.from(await result.blob.arrayBuffer()));

  const mergedBytes = readFileSync(join(outDir, "merged.pdf"));
  if (!mergedBytes.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
    throw new Error("Merged output is not a valid PDF (missing %PDF- header).");
  }

  const loaded = await PDFDocument.load(mergedBytes);
  const pageCount = loaded.getPageCount();
  if (pageCount !== 6) {
    throw new Error(`Expected 6 pages (2+3+1), got ${pageCount}`);
  }

  if (progress.length === 0) {
    throw new Error("No progress callbacks were emitted.");
  }
  if (progress[progress.length - 1].percent !== 100) {
    throw new Error(`Final progress was ${progress[progress.length - 1].percent}, expected 100.`);
  }

  // Reject empty merge
  let threw = false;
  try {
    await mergePdfs([a]);
  } catch {
    threw = true;
  }
  if (!threw) throw new Error("Expected merge of a single file to throw.");

  // Corrupted input
  threw = false;
  try {
    await mergePdfs([a, Buffer.from("not-a-pdf")]);
  } catch (error) {
    threw = true;
    console.log("  corrupted input rejected:", error.message ?? error);
  }
  if (!threw) throw new Error("Expected corrupted PDF to throw.");

  console.log("OK merge-pdf test");
  console.log(`  pages: ${pageCount}`);
  console.log(`  size: ${mergedBytes.length} bytes`);
  console.log(`  progress steps: ${progress.length}`);
  console.log(`  output: ${join(outDir, "merged.pdf")}`);
}

main().catch((error) => {
  console.error("FAIL", error);
  process.exit(1);
});

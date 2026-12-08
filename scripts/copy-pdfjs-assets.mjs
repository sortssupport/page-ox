// Copies the pdf.js worker + static assets (cmaps, standard fonts, wasm decoders, ICC profiles)
// from node_modules/pdfjs-dist into /public so the browser can load them same-origin.
//
// Runs automatically on `npm install` (postinstall). Re-run manually with:
//   npm run copy-pdfjs-assets
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = join(root, "node_modules", "pdfjs-dist");
const pub = join(root, "public");

if (!existsSync(pkg)) {
  console.warn("[copy-pdfjs-assets] pdfjs-dist not installed, skipping.");
  process.exit(0);
}

mkdirSync(pub, { recursive: true });

// Worker (loaded via GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs")
cpSync(join(pkg, "build", "pdf.worker.min.mjs"), join(pub, "pdf.worker.min.mjs"));

// Static asset folders (loaded via cMapUrl / standardFontDataUrl / wasmUrl / iccUrl = "/pdfjs/<dir>/")
const assetDirs = ["cmaps", "standard_fonts", "wasm", "iccs"];
const target = join(pub, "pdfjs");
rmSync(target, { recursive: true, force: true });
for (const dir of assetDirs) {
  const from = join(pkg, dir);
  if (existsSync(from)) {
    cpSync(from, join(target, dir), { recursive: true });
  }
}

console.log("[copy-pdfjs-assets] pdf.js worker and assets copied to /public");

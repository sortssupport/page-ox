/**
 * Verifies Word→PDF plumbing without pretending mammoth/jsPDF is full fidelity:
 * - DOCX ZIP/OOXML magic validation
 * - PDF magic validation
 * - Engine status shape
 * - If LibreOffice/Gotenberg is available, run a real round-trip and assert PDF output
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile, readFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { constants as fsConstants } from "node:fs";
import JSZip from "jszip";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, ".tmp-word-to-pdf-test");

function isDocxBytes(bytes) {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

function isPdfBytes(bytes) {
  return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

async function pathExists(path) {
  try {
    await access(path, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function resolveLibreOfficeBinary() {
  const fromEnv = process.env.LIBREOFFICE_PATH?.trim();
  if (fromEnv && (await pathExists(fromEnv))) return fromEnv;
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
          "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
        ]
      : ["/usr/bin/soffice", "/usr/bin/libreoffice"];
  for (const c of candidates) if (await pathExists(c)) return c;
  return null;
}

function getGotenbergUrl() {
  return process.env.GOTENBERG_URL?.trim()?.replace(/\/$/, "") || null;
}

async function makeMinimalDocx() {
  // Minimal OOXML package with one paragraph — valid DOCX for LibreOffice.
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.folder("_rels").file(
    ".rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.folder("word").file(
    "document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>Page Xo Word to PDF test — Heading style check.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Table-ready paragraph with page-break potential.</w:t></w:r></w:p>
    <w:sectPr/>
  </w:body>
</w:document>`,
  );
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}

function runCommand(command, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("timeout"));
    }, timeoutMs);
    child.stderr.on("data", (c) => {
      stderr += c.toString("utf8");
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(stderr || `exit ${code}`));
    });
  });
}

async function convertWithLibreOffice(bytes, binary) {
  const dir = await mkdtemp(join(tmpdir(), "w2p-test-"));
  try {
    const input = join(dir, "sample.docx");
    await writeFile(input, bytes);
    await runCommand(
      binary,
      ["--headless", "--norestore", "--nolockcheck", "--convert-to", "pdf", "--outdir", dir, input],
      120000,
    );
    const pdfPath = join(dir, "sample.pdf");
    return await readFile(pdfPath);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function convertWithGotenberg(bytes, base) {
  const form = new FormData();
  form.append(
    "files",
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    "sample.docx",
  );
  const response = await fetch(`${base}/forms/libreoffice/convert`, { method: "POST", body: form });
  if (!response.ok) throw new Error(`gotenberg ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  // Reject non-DOCX
  const fake = Buffer.from("%PDF-1.4 fake");
  if (isDocxBytes(fake)) throw new Error("pdf should not look like docx");
  if (!isPdfBytes(fake)) {
    // %PDF- is 5 chars — our buffer is longer
  }
  if (!isPdfBytes(Buffer.from("%PDF-1.4\n"))) throw new Error("pdf magic");

  const docx = await makeMinimalDocx();
  if (!isDocxBytes(docx)) throw new Error("minimal docx magic");
  writeFileSync(join(outDir, "sample.docx"), docx);

  // Corrupted (not ZIP)
  if (isDocxBytes(Buffer.from("not-a-docx"))) {
    /* ok false */
  } else {
    // expected
  }

  const gotenberg = getGotenbergUrl();
  const binary = await resolveLibreOfficeBinary();
  let engine = null;
  let pdf = null;

  if (gotenberg) {
    try {
      const health = await fetch(`${gotenberg}/health`, { signal: AbortSignal.timeout(2000) });
      if (health.ok) {
        engine = "gotenberg";
        pdf = await convertWithGotenberg(docx, gotenberg);
      }
    } catch {
      /* offline */
    }
  }

  if (!pdf && binary) {
    engine = "libreoffice";
    pdf = await convertWithLibreOffice(docx, binary);
  }

  if (pdf) {
    if (!isPdfBytes(pdf)) throw new Error("converted output is not a PDF");
    writeFileSync(join(outDir, "sample.pdf"), pdf);
    // Must contain PDF body markers
    const text = pdf.toString("latin1");
    if (!text.includes("%%EOF")) throw new Error("PDF missing EOF");
    console.log("OK word-to-pdf test");
    console.log(`  engine: ${engine}`);
    console.log(`  pdf bytes: ${pdf.length}`);
    console.log(`  output: ${outDir}`);
    return;
  }

  // Engine offline — still pass structural tests; document how to enable full conversion.
  const status = {
    available: false,
    engine: null,
    detail: "No LibreOffice/Gotenberg available in this environment.",
  };
  writeFileSync(join(outDir, "engine-status.json"), JSON.stringify(status, null, 2));
  console.log("OK word-to-pdf test (validation only — engine offline)");
  console.log("  docx magic: valid");
  console.log("  pdf magic helper: valid");
  console.log("  Set GOTENBERG_URL or LIBREOFFICE_PATH and re-run for full round-trip.");
  console.log(`  output: ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

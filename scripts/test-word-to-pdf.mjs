/**
 * Word to PDF (server): src/lib/server/docxConvert.ts and the /api/word-to-pdf route handler.
 * A full LibreOffice round trip runs only when GOTENBERG_URL or LIBREOFFICE_PATH works on this machine.
 */
import JSZip from "jszip";
import { assert, assertPdfHeader, bytesOf, runTests, save } from "./test-helpers.mjs";

// Route limits are read when the module loads.
process.env.WORD_TO_PDF_RATE_LIMIT = "6";
const realEngine = { gotenberg: process.env.GOTENBERG_URL, libreoffice: process.env.LIBREOFFICE_PATH };

const docx = await import("../src/lib/server/docxConvert.ts");
const route = await import("../src/app/api/word-to-pdf/route.ts");

async function makeMinimalDocx() {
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
  <w:body><w:p><w:r><w:t>Page Xo Word to PDF test.</w:t></w:r></w:p><w:sectPr/></w:body>
</w:document>`,
  );
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer" }));
}

let ipCounter = 0;
function post(body, { ip = `10.0.0.${++ipCounter}`, headers = {} } = {}) {
  return route.POST(
    new Request("http://localhost/api/word-to-pdf", { method: "POST", body, headers: { "x-forwarded-for": ip, ...headers } }),
  );
}

function form(...files) {
  const data = new FormData();
  for (const [bytes, name] of files) data.append("files", new File([bytes], name));
  return data;
}

async function expectStatus(responsePromise, status, pattern) {
  const response = await responsePromise;
  const body = await response.json().catch(() => ({}));
  assert.equal(response.status, status, `expected HTTP ${status}, got ${response.status}: ${JSON.stringify(body)}`);
  if (pattern) assert.match(String(body.error ?? body.detail), pattern);
  return body;
}

const sample = await makeMinimalDocx();

await runTests("word-to-pdf", {
  "magic-byte helpers": () => {
    assert.ok(docx.isDocxBytes(sample));
    assert.ok(!docx.isDocxBytes(Buffer.from("hello")));
    assert.ok(docx.isPdfBytes(Buffer.from("%PDF-1.7")));
    assert.ok(!docx.isPdfBytes(Buffer.from("PDF")));
  },
  "input validation errors are user-safe with HTTP statuses": async () => {
    const check = async (bytes, name, status, pattern) => {
      await assert.rejects(docx.convertDocxToPdf(bytes, name), (error) => {
        assert.ok(error instanceof docx.DocxConversionError, `expected DocxConversionError, got ${error}`);
        assert.equal(error.status, status);
        assert.match(error.message, pattern);
        return true;
      });
    };
    await check(Buffer.alloc(0), "a.docx", 400, /empty/);
    await check(sample, "old.doc", 400, /Legacy \.doc/);
    await check(sample, "a.txt", 400, /Unsupported file type/);
    await check(Buffer.from("not a zip at all"), "a.docx", 400, /not a valid \.docx/);
  },
  "route: rejects non-multipart and oversized bodies before reading them": async () => {
    await expectStatus(post("{}", { headers: { "content-type": "application/json" } }), 415);
    await expectStatus(
      post("x", { headers: { "content-type": "multipart/form-data; boundary=x", "content-length": String(60 * 1024 * 1024) } }),
      413,
    );
  },
  "route: requires at least one file": async () => {
    await expectStatus(post(new FormData()), 400, /at least one/);
  },
  "route: hides engine details when no engine is reachable": async () => {
    process.env.GOTENBERG_URL = "http://127.0.0.1:9";
    try {
      const body = await expectStatus(post(form([sample, "a.docx"])), 503, /temporarily unavailable/);
      assert.doesNotMatch(JSON.stringify(body), /127\.0\.0\.1|GOTENBERG/);
      const status = await docx.getPublicDocxEngineStatus();
      assert.equal(status.available, false);
      assert.doesNotMatch(JSON.stringify(status), /127\.0\.0\.1|GOTENBERG|soffice|Program Files/i);
    } finally {
      if (realEngine.gotenberg === undefined) delete process.env.GOTENBERG_URL;
      else process.env.GOTENBERG_URL = realEngine.gotenberg;
    }
  },
  "route: per-IP rate limit": async () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < 6; i++) await expectStatus(post(new FormData(), { ip }), 400);
    const response = await post(new FormData(), { ip });
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get("retry-after")) > 0);
    // Only the right-most X-Forwarded-For entry (added by our proxy) counts; a forged prefix doesn't dodge it.
    assert.equal((await post(new FormData(), { ip: `198.51.100.1, ${ip}` })).status, 429);
  },
  "full conversion (only when an engine is configured)": async () => {
    const status = await docx.getDocxEngineStatus();
    if (!status.available) {
      console.log("       skipped: set GOTENBERG_URL or LIBREOFFICE_PATH for a LibreOffice round trip");
      return;
    }
    const response = await post(form([sample, "sample.docx"]));
    assert.equal(response.status, 200, await response.clone().text());
    const pdf = await bytesOf(await response.blob());
    assertPdfHeader(pdf);
    save("word-to-pdf", "sample.pdf", pdf);
  },
});

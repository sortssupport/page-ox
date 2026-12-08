/** Client-side DOCX parsing: Mammoth reads OOXML into the HTML used by the browser renderer. */
import JSZip from "jszip";
import { assert, runTests } from "./test-helpers.mjs";
import { extractDocxHtml } from "../src/lib/pdf/wordToPdf.ts";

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
  <w:body><w:p><w:r><w:t>PageOx browser conversion test.</w:t></w:r></w:p><w:sectPr/></w:body>
</w:document>`,
  );
  return new Uint8Array(await zip.generateAsync({ type: "uint8array" })).buffer;
}

const sample = await makeMinimalDocx();

await runTests("word-to-pdf-browser", {
  "extracts DOCX content through Mammoth without uploading": async () => {
    const html = await extractDocxHtml(sample);
    assert.match(html, /PageOx browser conversion test\./);
    assert.doesNotMatch(html, /<script/i);
  },
  "rejects files that are not DOCX ZIP packages": async () => {
    await assert.rejects(extractDocxHtml(new TextEncoder().encode("not a docx").buffer), /not a valid \.docx/);
  },
});

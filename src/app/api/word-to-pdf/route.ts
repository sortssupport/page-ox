import { NextResponse } from "next/server";
import JSZip from "jszip";
import { convertDocxToPdf, DOCX_MAX_BYTES, getDocxEngineStatus, isPdfBytes } from "@/lib/server/docxConvert";

export const maxDuration = 120;

const MAX_FILES = 10;

function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/**
 * Convert one or more .docx files to PDF using LibreOffice (local) or Gotenberg.
 * Single file → application/pdf. Multiple files → ZIP of PDFs.
 */
export async function POST(request: Request) {
  const status = await getDocxEngineStatus();
  if (!status.available) {
    return jsonError(status.detail, 503, { engine: null, available: false });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Could not read the upload. Try again with a smaller .docx file.", 400);
  }

  const uploaded = form.getAll("files").filter((entry): entry is File => entry instanceof File);
  const single = form.get("file");
  if (single instanceof File) uploaded.unshift(single);

  if (uploaded.length === 0) return jsonError("Upload at least one .docx file.", 400);
  if (uploaded.length > MAX_FILES) return jsonError(`You can convert up to ${MAX_FILES} files at once.`, 400);

  try {
    const results: { filename: string; pdf: Buffer; engine: string }[] = [];

    for (const file of uploaded) {
      if (file.size === 0) return jsonError(`"${file.name}" is empty.`, 400);
      if (file.size > DOCX_MAX_BYTES) {
        return jsonError(`"${file.name}" exceeds the ${Math.round(DOCX_MAX_BYTES / (1024 * 1024))} MB limit.`, 400);
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const converted = await convertDocxToPdf(bytes, file.name);
      if (!isPdfBytes(converted.pdf)) {
        return jsonError(`Conversion of "${file.name}" did not produce a valid PDF.`, 500);
      }
      results.push({ filename: converted.filename, pdf: converted.pdf, engine: converted.engine });
    }

    if (results.length === 1) {
      const [one] = results;
      return new NextResponse(new Uint8Array(one.pdf), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${one.filename.replace(/"/g, "")}"`,
          "Content-Length": String(one.pdf.byteLength),
          "X-Conversion-Engine": one.engine,
          "Cache-Control": "no-store",
        },
      });
    }

    const zip = new JSZip();
    const used = new Map<string, number>();
    for (const part of results) {
      const count = used.get(part.filename) ?? 0;
      used.set(part.filename, count + 1);
      const name = count === 0 ? part.filename : part.filename.replace(/\.pdf$/i, `_${count + 1}.pdf`);
      zip.file(name, part.pdf);
    }
    const zipBytes = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    return new NextResponse(new Uint8Array(zipBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="word-to-pdf.zip"`,
        "Content-Length": String(zipBytes.byteLength),
        "X-Conversion-Engine": results[0]?.engine ?? status.engine ?? "unknown",
        "X-File-Count": String(results.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Conversion failed.";
    const lower = message.toLowerCase();
    const statusCode =
      lower.includes("not a valid") ||
      lower.includes("unsupported") ||
      lower.includes("legacy .doc") ||
      lower.includes("empty")
        ? 400
        : lower.includes("not configured") || lower.includes("not installed") || lower.includes("not reachable")
          ? 503
          : 500;
    return jsonError(message, statusCode);
  }
}

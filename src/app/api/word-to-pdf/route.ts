import { NextResponse } from "next/server";
import JSZip from "jszip";
import {
  convertDocxToPdf,
  DOCX_MAX_BYTES,
  DocxConversionError,
  getDocxEngineStatus,
  isPdfBytes,
} from "@/lib/server/docxConvert";
import { ConcurrencyLimiter, getClientIp, RateLimiter } from "@/lib/server/rateLimit";

export const maxDuration = 120;

const MAX_FILES = 10;
/** Upper bound for the whole multipart body (all files together). */
const MAX_BODY_BYTES = 50 * 1024 * 1024;

function envInt(name: string, fallback: number): number {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Per-IP request allowance (per server instance). */
const requests = new RateLimiter(envInt("WORD_TO_PDF_RATE_LIMIT", 20), 10 * 60 * 1000);
/** LibreOffice is heavy: only a few conversions run at once, a few more may wait. */
const conversions = new ConcurrencyLimiter(envInt("WORD_TO_PDF_CONCURRENCY", 2), envInt("WORD_TO_PDF_QUEUE", 8));

function jsonError(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

class BodyTooLargeError extends Error {}

/** Read the request body, refusing to buffer more than `limit` bytes. */
async function readBodyLimited(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  if (!request.body) return new Uint8Array(new ArrayBuffer(0));
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Convert one or more .docx files to PDF using LibreOffice (local) or Gotenberg.
 * Single file → application/pdf. Multiple files → ZIP of PDFs.
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (requests.hit(ip)) {
    return jsonError("Too many conversions from your network. Please wait a few minutes and try again.", 429, {
      "Retry-After": String(requests.retryAfterSeconds(ip)),
    });
  }

  const tooLarge = `Uploads are limited to ${Math.round(MAX_BODY_BYTES / (1024 * 1024))} MB in total.`;
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return jsonError(tooLarge, 413);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    return jsonError("Upload .docx files as multipart form data.", 415);
  }

  let form: FormData;
  try {
    const body = await readBodyLimited(request, MAX_BODY_BYTES);
    form = await new Response(body, { headers: { "Content-Type": contentType } }).formData();
  } catch (error) {
    if (error instanceof BodyTooLargeError) return jsonError(tooLarge, 413);
    return jsonError("Could not read the upload. Try again with a smaller .docx file.", 400);
  }

  const uploaded = form.getAll("files").filter((entry): entry is File => entry instanceof File);
  const single = form.get("file");
  if (single instanceof File) uploaded.unshift(single);

  if (uploaded.length === 0) return jsonError("Upload at least one .docx file.", 400);
  if (uploaded.length > MAX_FILES) return jsonError(`You can convert up to ${MAX_FILES} files at once.`, 400);
  for (const file of uploaded) {
    if (file.size === 0) return jsonError(`"${file.name}" is empty.`, 400);
    if (file.size > DOCX_MAX_BYTES) {
      return jsonError(`"${file.name}" exceeds the ${Math.round(DOCX_MAX_BYTES / (1024 * 1024))} MB limit.`, 413);
    }
  }

  const status = await getDocxEngineStatus();
  if (!status.available) {
    console.error(`[word-to-pdf] ${status.detail}`);
    return jsonError("Word to PDF conversion is temporarily unavailable. Please try again later.", 503);
  }

  try {
    const outcome = await conversions.run(async () => {
      const results: { filename: string; pdf: Buffer; engine: string }[] = [];
      for (const file of uploaded) {
        const bytes = Buffer.from(await file.arrayBuffer());
        const converted = await convertDocxToPdf(bytes, file.name, status);
        if (!isPdfBytes(converted.pdf)) {
          throw new DocxConversionError(`Conversion of "${file.name}" did not produce a valid PDF.`, 502);
        }
        results.push({ filename: converted.filename, pdf: converted.pdf, engine: converted.engine });
      }
      return results;
    });

    if (!outcome) {
      return jsonError("The converter is busy right now. Please try again in a minute.", 503, { "Retry-After": "30" });
    }
    const results = outcome.value;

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
    if (error instanceof DocxConversionError) return jsonError(error.message, error.status);
    console.error("[word-to-pdf] Unexpected conversion error:", error);
    return jsonError("Conversion failed. Please try again.", 500);
  }
}

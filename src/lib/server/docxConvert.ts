import { spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { constants as fsConstants } from "node:fs";
import type { DocxEngine, DocxEngineStatus } from "@/lib/pdf/wordToPdfTypes";

export type { DocxEngine, DocxEngineStatus };

export interface ConvertDocxResult {
  pdf: Buffer;
  engine: DocxEngine;
  filename: string;
}

const MAX_DOCX_BYTES = 40 * 1024 * 1024;

/** An error whose message is safe to show to users, with the HTTP status to answer with. */
export class DocxConversionError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DocxConversionError";
    this.status = status;
  }
}

const UNAVAILABLE_MESSAGE = "Word to PDF conversion is temporarily unavailable. Please try again later.";
const CONVERT_FAILED_MESSAGE =
  "This document could not be converted. It may be corrupted, password-protected or use unsupported features.";

/** True when bytes look like a ZIP-based Office Open XML (.docx) package. */
export function isDocxBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

export function isPdfBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

function sanitizeBaseName(name: string): string {
  const base = basename(name).replace(/[^\w.\- ()[\]]+/g, "_").replace(/^\.+/, "");
  const stem = base.replace(/\.[^.]+$/, "") || "document";
  return stem.slice(0, 80);
}

function ensureDocxName(name: string): string {
  const stem = sanitizeBaseName(name);
  return `${stem}.docx`;
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path, fsConstants.X_OK);
    return true;
  } catch {
    try {
      await access(path, fsConstants.F_OK);
      return true;
    } catch {
      return false;
    }
  }
}

/** Resolve LibreOffice / soffice binary from env or common install locations. */
export async function resolveLibreOfficeBinary(): Promise<string | null> {
  const fromEnv = process.env.LIBREOFFICE_PATH?.trim();
  if (fromEnv && (await pathExists(fromEnv))) return fromEnv;

  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
          "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
        ]
      : ["/usr/bin/soffice", "/usr/bin/libreoffice", "/usr/lib/libreoffice/program/soffice", "/snap/bin/libreoffice"];

  for (const candidate of candidates) {
    if (await pathExists(candidate)) return candidate;
  }

  // Last resort: hope soffice is on PATH (spawn will fail clearly if not).
  return process.platform === "win32" ? null : "soffice";
}

export function getGotenbergUrl(): string | null {
  const raw = process.env.GOTENBERG_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/$/, "");
}

/** Report which genuine rendering engine (if any) can convert DOCX → PDF. */
export async function getDocxEngineStatus(): Promise<DocxEngineStatus> {
  const gotenberg = getGotenbergUrl();
  if (gotenberg) {
    try {
      const response = await fetch(`${gotenberg}/health`, { method: "GET", signal: AbortSignal.timeout(2500) });
      if (response.ok) {
        return {
          available: true,
          engine: "gotenberg",
          detail: `Gotenberg (LibreOffice) is reachable at ${gotenberg}.`,
        };
      }
      return {
        available: false,
        engine: null,
        detail: `GOTENBERG_URL is set (${gotenberg}) but /health returned HTTP ${response.status}.`,
      };
    } catch {
      return {
        available: false,
        engine: null,
        detail: `GOTENBERG_URL is set (${gotenberg}) but the service is not reachable. Start the Gotenberg container or fix the URL.`,
      };
    }
  }

  const binary = await resolveLibreOfficeBinary();
  if (!binary || binary === "soffice") {
    // Probe PATH soffice quickly on non-Windows when we fell back to the name only.
    if (binary === "soffice") {
      try {
        await runCommand(binary, ["--version"], 5000);
        return {
          available: true,
          engine: "libreoffice",
          detail: "LibreOffice (soffice) is available on PATH.",
        };
      } catch {
        /* continue to unavailable */
      }
    }
    return {
      available: false,
      engine: null,
      detail:
        "No DOCX rendering engine is configured. Install LibreOffice and set LIBREOFFICE_PATH, or run Gotenberg and set GOTENBERG_URL (see docker-compose).",
    };
  }

  return {
    available: true,
    engine: "libreoffice",
    detail: `LibreOffice found at ${binary}.`,
  };
}

/**
 * Engine status that is safe to show to visitors: whether conversion works, never how it is
 * configured. The full detail is logged on the server.
 */
export async function getPublicDocxEngineStatus(): Promise<DocxEngineStatus> {
  const status = await getDocxEngineStatus();
  if (!status.available) {
    console.warn(`[word-to-pdf] ${status.detail}`);
    return { available: false, engine: null, detail: "Word to PDF conversion is temporarily unavailable." };
  }
  return { available: true, engine: status.engine, detail: "The LibreOffice conversion engine is online." };
}

function runCommand(command: string, args: string[], timeoutMs: number): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, HOME: process.env.HOME ?? tmpdir() },
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s running ${basename(command)}.`));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr.trim() || stdout.trim() || `${basename(command)} exited with code ${code}.`));
    });
  });
}

async function convertWithLibreOffice(bytes: Buffer, originalName: string): Promise<ConvertDocxResult> {
  const binary = await resolveLibreOfficeBinary();
  if (!binary) throw new DocxConversionError(UNAVAILABLE_MESSAGE, 503);

  const dir = await mkdtemp(join(tmpdir(), "pagexo-docx-"));
  const inputName = ensureDocxName(originalName);
  const inputPath = join(dir, inputName);
  const profileDir = join(dir, "profile");

  try {
    await writeFile(inputPath, bytes);
    // Isolated user profile avoids lock conflicts when multiple conversions run.
    const args = [
      "-env:UserInstallation=" + pathToFileUrl(profileDir),
      "--headless",
      "--norestore",
      "--nolockcheck",
      "--nodefault",
      "--nofirststartwizard",
      "--convert-to",
      "pdf:writer_pdf_Export",
      "--outdir",
      dir,
      inputPath,
    ];

    try {
      await runCommand(binary, args, 120_000);
    } catch (error) {
      console.error("[word-to-pdf] LibreOffice failed:", error);
      throw new DocxConversionError(CONVERT_FAILED_MESSAGE, 422);
    }

    const pdfName = `${sanitizeBaseName(originalName)}.pdf`;
    const pdfPath = join(dir, pdfName);
    let pdf: Buffer;
    try {
      pdf = await readFile(pdfPath);
    } catch {
      // LibreOffice sometimes alters the stem; pick the only PDF in the folder.
      const { readdir } = await import("node:fs/promises");
      const files = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith(".pdf"));
      if (files.length === 0) {
        throw new DocxConversionError(CONVERT_FAILED_MESSAGE, 422);
      }
      pdf = await readFile(join(dir, files[0]));
    }

    if (!isPdfBytes(pdf)) {
      console.error("[word-to-pdf] LibreOffice produced output without a PDF header.");
      throw new DocxConversionError(CONVERT_FAILED_MESSAGE, 502);
    }

    return { pdf, engine: "libreoffice", filename: pdfName };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

function pathToFileUrl(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  if (/^[A-Za-z]:/.test(normalized)) {
    return `file:///${normalized}`;
  }
  return `file://${normalized.startsWith("/") ? "" : "/"}${normalized}`;
}

async function convertWithGotenberg(bytes: Buffer, originalName: string): Promise<ConvertDocxResult> {
  const base = getGotenbergUrl();
  if (!base) throw new DocxConversionError(UNAVAILABLE_MESSAGE, 503);

  const form = new FormData();
  const filename = ensureDocxName(originalName);
  form.append(
    "files",
    new Blob([new Uint8Array(bytes)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filename,
  );

  let response: Response;
  try {
    response = await fetch(`${base}/forms/libreoffice/convert`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    console.error("[word-to-pdf] Could not reach Gotenberg:", error);
    throw new DocxConversionError(UNAVAILABLE_MESSAGE, 503);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    // Log the engine's details for the operator; users get a generic message.
    console.error(`[word-to-pdf] Gotenberg returned HTTP ${response.status}: ${text.slice(0, 500)}`);
    throw new DocxConversionError(CONVERT_FAILED_MESSAGE, 422);
  }

  const pdf = Buffer.from(await response.arrayBuffer());
  if (!isPdfBytes(pdf)) {
    console.error("[word-to-pdf] Gotenberg returned output without a PDF header.");
    throw new DocxConversionError(CONVERT_FAILED_MESSAGE, 502);
  }
  return { pdf, engine: "gotenberg", filename: `${sanitizeBaseName(originalName)}.pdf` };
}

/**
 * Convert a DOCX buffer to PDF using Gotenberg (preferred when configured) or local LibreOffice.
 * This is a real Writer → PDF export — not HTML/text extraction.
 * Pass an engine status the caller already obtained to skip a second health check.
 */
export async function convertDocxToPdf(
  bytes: Buffer,
  originalName: string,
  knownStatus?: DocxEngineStatus,
): Promise<ConvertDocxResult> {
  if (bytes.byteLength === 0) throw new DocxConversionError("The uploaded file is empty.", 400);
  if (bytes.byteLength > MAX_DOCX_BYTES) {
    throw new DocxConversionError(`Each DOCX must be ${Math.round(MAX_DOCX_BYTES / (1024 * 1024))} MB or smaller.`, 413);
  }

  const ext = extname(originalName).toLowerCase();
  if (ext === ".doc") {
    throw new DocxConversionError(
      "Legacy .doc files are not supported. Open the file in Word and save it as .docx.",
      400,
    );
  }
  if (ext && ext !== ".docx") {
    throw new DocxConversionError("Unsupported file type. Upload a .docx file.", 400);
  }
  if (!isDocxBytes(bytes)) {
    throw new DocxConversionError(
      "This file is not a valid .docx package (missing ZIP/OOXML header). It may be corrupted.",
      400,
    );
  }

  const status = knownStatus ?? (await getDocxEngineStatus());
  if (!status.available || !status.engine) {
    console.error(`[word-to-pdf] ${status.detail}`);
    throw new DocxConversionError(UNAVAILABLE_MESSAGE, 503);
  }

  if (status.engine === "gotenberg") return convertWithGotenberg(bytes, originalName);
  return convertWithLibreOffice(bytes, originalName);
}

export const DOCX_MAX_BYTES = MAX_DOCX_BYTES;

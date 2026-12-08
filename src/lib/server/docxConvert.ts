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
  if (!binary) throw new Error("LibreOffice is not installed on this server.");

  const dir = await mkdtemp(join(tmpdir(), "pagexo-docx-"));
  const inputName = ensureDocxName(originalName);
  const inputPath = join(dir, inputName);
  const profileDir = join(dir, "profile");

  try {
    await writeFile(inputPath, bytes);
    // Isolated user profile avoids lock conflicts when multiple conversions run.
    const args = [
      `--accept=socket,host=127.0.0.1,port=0;urp;`,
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

    await runCommand(binary, args, 120_000);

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
        throw new Error("LibreOffice finished without producing a PDF. The document may be corrupted or password-protected.");
      }
      pdf = await readFile(join(dir, files[0]));
    }

    if (!isPdfBytes(pdf)) {
      throw new Error("LibreOffice produced an invalid PDF.");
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
  if (!base) throw new Error("GOTENBERG_URL is not configured.");

  const form = new FormData();
  const filename = ensureDocxName(originalName);
  form.append(
    "files",
    new Blob([new Uint8Array(bytes)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    filename,
  );

  const response = await fetch(`${base}/forms/libreoffice/convert`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Gotenberg conversion failed (HTTP ${response.status})${text ? `: ${text.slice(0, 240)}` : ""}.`,
    );
  }

  const pdf = Buffer.from(await response.arrayBuffer());
  if (!isPdfBytes(pdf)) throw new Error("Gotenberg returned an invalid PDF.");
  return { pdf, engine: "gotenberg", filename: `${sanitizeBaseName(originalName)}.pdf` };
}

/**
 * Convert a DOCX buffer to PDF using Gotenberg (preferred when configured) or local LibreOffice.
 * This is a real Writer → PDF export — not HTML/text extraction.
 */
export async function convertDocxToPdf(bytes: Buffer, originalName: string): Promise<ConvertDocxResult> {
  if (bytes.byteLength === 0) throw new Error("The uploaded file is empty.");
  if (bytes.byteLength > MAX_DOCX_BYTES) {
    throw new Error(`Each DOCX must be ${Math.round(MAX_DOCX_BYTES / (1024 * 1024))} MB or smaller.`);
  }

  const ext = extname(originalName).toLowerCase();
  if (ext === ".doc") {
    throw new Error("Legacy .doc files are not supported. Open the file in Word and save it as .docx.");
  }
  if (ext && ext !== ".docx") {
    throw new Error(`Unsupported file type "${ext}". Upload a .docx file.`);
  }
  if (!isDocxBytes(bytes)) {
    throw new Error("This file is not a valid .docx package (missing ZIP/OOXML header). It may be corrupted.");
  }

  const status = await getDocxEngineStatus();
  if (!status.available || !status.engine) {
    throw new Error(status.detail);
  }

  if (status.engine === "gotenberg") return convertWithGotenberg(bytes, originalName);
  return convertWithLibreOffice(bytes, originalName);
}

export const DOCX_MAX_BYTES = MAX_DOCX_BYTES;

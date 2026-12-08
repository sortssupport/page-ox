import { connection, NextResponse } from "next/server";
import { getPublicDocxEngineStatus } from "@/lib/server/docxConvert";

/**
 * Reports whether a genuine LibreOffice-based DOCX→PDF engine is available.
 * Internal details (service URLs, install paths) are logged on the server, never returned.
 */
export async function GET() {
  await connection(); // always check at request time, never at build time
  return NextResponse.json(await getPublicDocxEngineStatus(), { headers: { "Cache-Control": "no-store" } });
}

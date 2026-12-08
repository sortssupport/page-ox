import { NextResponse } from "next/server";
import { getDocxEngineStatus } from "@/lib/server/docxConvert";

/** Reports whether a genuine LibreOffice-based DOCX→PDF engine is available. */
export async function GET() {
  const status = await getDocxEngineStatus();
  return NextResponse.json(status, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

import { revalidateTag } from "next/cache";
import { isAdminRequest, isSameOriginRequest } from "@/lib/admin/auth";
import { readStoredAdminConfig, SITE_CONFIG_TAG, writeAdminConfig } from "@/lib/server/siteConfig";

/**
 * GET /api/admin/config  -> the full, site-wide admin configuration (admin only)
 * PUT /api/admin/config  -> replace it (admin only). Body: the full AdminConfig JSON.
 */

const MAX_BODY_BYTES = 2 * 1024 * 1024;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request): Promise<Response> {
  if (!(await isAdminRequest(request))) return json({ error: "Not signed in." }, 401);
  try {
    return json({ config: await readStoredAdminConfig() });
  } catch (error) {
    console.error("[admin] Could not read settings:", error);
    return json({ error: "Could not read settings on the server." }, 500);
  }
}

export async function PUT(request: Request): Promise<Response> {
  if (!(await isAdminRequest(request))) return json({ error: "Not signed in." }, 401);
  if (!isSameOriginRequest(request)) return json({ error: "Invalid request origin." }, 403);

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return json({ error: "Settings are too large." }, 413);

  let text: string;
  try {
    text = await request.text();
  } catch {
    return json({ error: "Could not read the request." }, 400);
  }
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return json({ error: "Settings are too large." }, 413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "Settings must be valid JSON." }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ error: "Settings must be a JSON object." }, 400);
  }

  try {
    const saved = await writeAdminConfig(body);
    // Expire immediately so the next visitor request re-reads the file.
    revalidateTag(SITE_CONFIG_TAG, { expire: 0 });
    return json({ config: saved });
  } catch (error) {
    console.error("[admin] Could not save settings:", error);
    return json(
      { error: "Could not save settings on the server. Check that the data directory is writable." },
      500,
    );
  }
}

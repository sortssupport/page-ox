import {
  createAdminToken,
  getAdminAuthConfigError,
  isSameOriginRequest,
  serializeAdminCookie,
  verifyAdminPassword,
} from "@/lib/admin/auth";
import { getClientIp, RateLimiter } from "@/lib/server/rateLimit";

/**
 * POST /api/admin/login  { password: string }
 * Sets the signed session cookie on success.
 */

/** 8 failed attempts per IP per 15 minutes (per server instance; see lib/server/rateLimit.ts). */
const failures = new RateLimiter(8, 15 * 60 * 1000);

function json(body: unknown, status = 200, extra?: HeadersInit): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });
}

export async function POST(request: Request): Promise<Response> {
  const configError = getAdminAuthConfigError();
  if (configError) return json({ ok: false, error: configError }, 503);

  if (!isSameOriginRequest(request)) return json({ ok: false, error: "Invalid request origin." }, 403);

  const key = getClientIp(request);
  if (failures.isLimited(key)) {
    return json({ ok: false, error: "Too many failed attempts. Please try again in a few minutes." }, 429, {
      "Retry-After": String(failures.retryAfterSeconds(key)),
    });
  }

  let password: unknown;
  try {
    const body: unknown = await request.json();
    password = typeof body === "object" && body !== null ? (body as { password?: unknown }).password : undefined;
  } catch {
    return json({ ok: false, error: "Invalid request." }, 400);
  }

  if (!(await verifyAdminPassword(password))) {
    failures.hit(key);
    return json({ ok: false, error: "Incorrect password." }, 401);
  }

  failures.reset(key);
  try {
    const token = await createAdminToken();
    return json({ ok: true }, 200, { "Set-Cookie": serializeAdminCookie(token) });
  } catch {
    return json({ ok: false, error: "Could not start a session. Check server configuration." }, 500);
  }
}

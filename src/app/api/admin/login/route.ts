import { createAdminToken, serializeAdminCookie, verifyAdminPassword } from "@/lib/admin/auth";

/**
 * POST /api/admin/login  { password: string }
 * Sets the signed session cookie on success.
 */

const MAX_FAILURES = 8;
const WINDOW_MS = 15 * 60 * 1000;
/** Best-effort, per-instance brute-force throttle (resets on restart / differs per serverless instance). */
const failures = new Map<string, { count: number; first: number }>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function isLimited(key: string, now: number): boolean {
  const entry = failures.get(key);
  if (!entry) return false;
  if (now - entry.first > WINDOW_MS) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key: string, now: number): void {
  const entry = failures.get(key);
  if (!entry || now - entry.first > WINDOW_MS) failures.set(key, { count: 1, first: now });
  else entry.count += 1;
  if (failures.size > 1000) {
    for (const [k, v] of failures) if (now - v.first > WINDOW_MS) failures.delete(k);
  }
}

function json(body: unknown, status = 200, extra?: HeadersInit): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
    return json({ ok: false, error: "Admin login is not configured on this server. Set ADMIN_PASSWORD." }, 503);
  }

  const now = Date.now();
  const key = clientKey(request);
  if (isLimited(key, now)) {
    return json({ ok: false, error: "Too many failed attempts. Please try again in a few minutes." }, 429, {
      "Retry-After": String(Math.ceil(WINDOW_MS / 1000)),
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
    recordFailure(key, now);
    return json({ ok: false, error: "Incorrect password." }, 401);
  }

  failures.delete(key);
  try {
    const token = await createAdminToken();
    return json({ ok: true }, 200, { "Set-Cookie": serializeAdminCookie(token) });
  } catch {
    return json({ ok: false, error: "Could not start a session. Check server configuration." }, 500);
  }
}

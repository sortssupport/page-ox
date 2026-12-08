/**
 * Cookie-based admin authentication helpers (server-side; no "use client").
 *
 * ENVIRONMENT
 *   ADMIN_PASSWORD        The admin password. In development it falls back to "admin123" so the
 *                         panel works out of the box. THE FALLBACK IS FOR LOCAL DEV ONLY: in
 *                         production (NODE_ENV === "production") a missing ADMIN_PASSWORD makes
 *                         every login fail. Always set a strong ADMIN_PASSWORD when deploying.
 *   ADMIN_SESSION_SECRET  Optional separate secret used to sign session tokens. Defaults to a key
 *                         derived from ADMIN_PASSWORD (changing the password logs everyone out).
 *
 * HOW IT WORKS
 *   Login: verifyAdminPassword(input) -> createAdminToken() -> set cookie ADMIN_COOKIE_NAME with
 *   getAdminCookieOptions(). Tokens look like "<expiryMs>.<hmacSha256Hex>" and are verified with
 *   verifyAdminToken(), which works in route handlers, Server Components and `proxy.ts`
 *   (Next.js 16's replacement for middleware) because it only uses Web Crypto.
 *
 *   Example route handler:
 *     const { password } = await request.json();
 *     if (!(await verifyAdminPassword(password))) return new Response("Unauthorized", { status: 401 });
 *     const res = Response.json({ ok: true });
 *     res.headers.append("Set-Cookie", serializeAdminCookie(await createAdminToken()));
 *     return res;
 */

export const ADMIN_COOKIE_NAME = "pagexo_admin_session";
/** Session lifetime: 8 hours. */
export const ADMIN_SESSION_SECONDS = 60 * 60 * 8;

const DEV_FALLBACK_PASSWORD = "admin123";

const encoder = new TextEncoder();

function getConfiguredPassword(): string | null {
  const fromEnv = process.env.ADMIN_PASSWORD;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  if (process.env.NODE_ENV !== "production") return DEV_FALLBACK_PASSWORD;
  return null;
}

/** True when running with the insecure dev-only default password. */
export function isUsingDefaultAdminPassword(): boolean {
  return !process.env.ADMIN_PASSWORD && process.env.NODE_ENV !== "production";
}

function getSigningSecret(): string | null {
  const explicit = process.env.ADMIN_SESSION_SECRET;
  if (explicit) return explicit;
  const password = getConfiguredPassword();
  return password ? `pagexo-admin:${password}` : null;
}

/* ---------------------------------- crypto --------------------------------- */

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmac(message: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/** Constant-time string comparison. */
function safeEqual(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  let diff = aBytes.length ^ bBytes.length;
  const length = Math.max(aBytes.length, bBytes.length);
  for (let i = 0; i < length; i++) diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  return diff === 0;
}

/* ---------------------------------- API ------------------------------------ */

/** Check a submitted password against ADMIN_PASSWORD (constant-time). */
export async function verifyAdminPassword(input: unknown): Promise<boolean> {
  const expected = getConfiguredPassword();
  if (!expected) {
    console.error("[admin] ADMIN_PASSWORD is not set; admin login is disabled in production.");
    return false;
  }
  if (typeof input !== "string" || input.length === 0 || input.length > 512) return false;
  // Compare HMACs of both values so the comparison time never depends on the password length.
  const secret = getSigningSecret() ?? "unset";
  const [a, b] = await Promise.all([hmac(input, secret), hmac(expected, secret)]);
  return safeEqual(a, b);
}

/** Create a signed session token valid for ADMIN_SESSION_SECONDS. */
export async function createAdminToken(now = Date.now()): Promise<string> {
  const secret = getSigningSecret();
  if (!secret) throw new Error("Admin authentication is not configured (set ADMIN_PASSWORD).");
  const expires = now + ADMIN_SESSION_SECONDS * 1000;
  const payload = `admin.${expires}`;
  return `${expires}.${await hmac(payload, secret)}`;
}

/** Verify signature and expiry of a token from the admin cookie. */
export async function verifyAdminToken(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const secret = getSigningSecret();
  if (!secret) return false;
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const expiresRaw = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires < now) return false;
  const expected = await hmac(`admin.${expires}`, secret);
  return safeEqual(signature, expected);
}

export interface AdminCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax" | "strict";
  path: string;
  maxAge: number;
}

/** Options for `cookies().set(ADMIN_COOKIE_NAME, token, getAdminCookieOptions())`. */
export function getAdminCookieOptions(): AdminCookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  };
}

/** Build a raw Set-Cookie header value for the session token (or an expired one when token is null). */
export function serializeAdminCookie(token: string | null): string {
  const o = getAdminCookieOptions();
  const parts = [`${ADMIN_COOKIE_NAME}=${token ?? ""}`, `Path=${o.path}`, "HttpOnly", `SameSite=${o.sameSite === "strict" ? "Strict" : "Lax"}`];
  if (o.secure) parts.push("Secure");
  parts.push(token ? `Max-Age=${o.maxAge}` : "Max-Age=0");
  return parts.join("; ");
}

/** Read the admin cookie value out of a raw `Cookie` request header. */
export function readAdminCookie(cookieHeader: string | null | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === ADMIN_COOKIE_NAME) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return undefined;
}

/** Is this request authenticated as admin? (route handlers / proxy) */
export async function isAdminRequest(request: Request): Promise<boolean> {
  return verifyAdminToken(readAdminCookie(request.headers.get("cookie")));
}

/**
 * Is the current Server Component / Server Action request authenticated as admin?
 * Uses `next/headers` (async `cookies()` in Next.js 16).
 */
export async function isAdminAuthenticated(): Promise<boolean> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE_NAME)?.value);
}

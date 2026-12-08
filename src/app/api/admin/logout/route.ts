import { serializeAdminCookie } from "@/lib/admin/auth";

/** POST /api/admin/logout - clears the admin session cookie. */
export async function POST(): Promise<Response> {
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store", "Set-Cookie": serializeAdminCookie(null) } },
  );
}

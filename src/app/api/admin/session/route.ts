import { isAdminRequest } from "@/lib/admin/auth";

/** GET /api/admin/session -> { authenticated: boolean } */
export async function GET(request: Request): Promise<Response> {
  const authenticated = await isAdminRequest(request);
  return Response.json({ authenticated }, { headers: { "Cache-Control": "no-store" } });
}

import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "@/lib/admin/auth";

/** Protects /admin/* pages. (Next.js 16 `proxy` replaces `middleware`.) */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLogin = pathname === "/admin/login" || pathname === "/admin/login/";
  const authenticated = await verifyAdminToken(request.cookies.get(ADMIN_COOKIE_NAME)?.value);

  if (isLogin) {
    // Already signed in: skip the login form.
    if (authenticated) return NextResponse.redirect(new URL("/admin", request.url));
    return NextResponse.next();
  }

  if (!authenticated) {
    const url = new URL("/admin/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};

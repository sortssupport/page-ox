"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./Footer";

/** Hides the public footer on admin routes. */
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return <Footer />;
}

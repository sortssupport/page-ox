import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Page Xo Admin" },
  robots: { index: false, follow: false, nocache: true },
};

/**
 * The root layout wraps every page with the public Header/Footer. The admin area is a separate
 * application shell, so it covers the whole viewport with its own scroll container.
 */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div className="fixed inset-0 z-[100] overflow-y-auto bg-surface text-navy">{children}</div>;
}

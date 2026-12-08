import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

// Access is enforced by src/proxy.ts (cookie check on every /admin/* request except /admin/login).
export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}

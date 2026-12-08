"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { siteConfig } from "@/lib/site";

/** Only allow same-site /admin paths as post-login destinations. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/admin") && !value.startsWith("//") && !value.includes("\\") ? value : "/admin";
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password) {
      setError("Enter the admin password.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed. Please try again.");
        setLoading(false);
        return;
      }
      const next = safeNext(new URLSearchParams(window.location.search).get("next"));
      router.replace(next);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-navy px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-2.5 text-white">
          <Image src={siteConfig.logo.mark} alt="" width={40} height={40} className="size-10 object-contain" />
          <span className="font-display text-2xl font-extrabold uppercase">
            PAGE<span className="ml-1 text-blue">XO</span>
          </span>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-lift sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-soft text-blue">
              <LockKeyhole className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-navy">Admin sign in</h1>
              <p className="text-sm text-muted">Enter your password to continue.</p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {error && <Alert variant="error">{error}</Alert>}
            <Input
              label="Password"
              type="password"
              name="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" size="lg" loading={loading} className="w-full">
              Sign in
            </Button>
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-white/60">Restricted area. Access is limited to site administrators.</p>
      </div>
    </main>
  );
}

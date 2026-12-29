"use client";

import Link from "next/link";
import { useState } from "react";

export function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/app/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identifier, password }) });
      if (res.ok) { window.location.href = "/app"; return; }
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      setError(body?.message ?? "Could not sign in.");
    } catch {
      setError("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-4">
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">Email or phone</span>
        <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required
          className="rounded-xl border border-hairline bg-surface px-4 py-3 text-foreground outline-none focus:border-primary" />
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">Password</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required
          className="rounded-xl border border-hairline bg-surface px-4 py-3 text-foreground outline-none focus:border-primary" />
      </label>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <button type="submit" disabled={busy}
        className="rounded-xl bg-primary px-4 py-3 font-medium text-black disabled:opacity-60">
        {busy ? "Signing in..." : "Sign in"}
      </button>
      <Link href="/app/reset" className="text-sm text-muted underline">Forgot your password?</Link>
      <Link href="/app/signup" className="rounded-xl border border-hairline-strong px-4 py-3 text-center font-medium">Create a new account</Link>
      <Link href="/driver" className="text-center text-sm text-muted underline">I am a driver, I have a code</Link>
    </form>
  );
}

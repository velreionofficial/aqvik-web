"use client";

/** S118: a new account, or a new password: the details, then the 6-digit code sent to the email. */
import Link from "next/link";
import { useEffect, useState } from "react";

import { detailsProblem, type Problem } from "@/lib/app/signup";

const SAY: Record<Problem, string> = { name: "Write your name.", email: "Write a full email, like name@gmail.com.", password: "The password needs at least 8 characters, with a letter and a number.", same: "The two passwords are not the same.", terms: "Tick the box to agree to the Terms first.", code: "Write the 6-digit code from the email." };
const field = "h-12 w-full min-w-0 rounded-xl border border-hairline bg-surface px-4 text-base text-foreground outline-none focus:border-primary";
const primary = "min-h-12 rounded-xl bg-primary px-4 font-medium text-black disabled:opacity-60";
const label = "grid gap-1.5 text-sm text-muted";

export function AccountForm({ kind }: { kind: "signup" | "reset" }) {
  const [v, setV] = useState({ name: "", email: "", password: "", again: "", agreed: false }); const [step, setStep] = useState<"details" | "code">("details");
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const set = (k: keyof typeof v, x: string | boolean) => { setV({ ...v, [k]: x }); setError(null); };
  async function send(body: Record<string, unknown>): Promise<boolean> {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/app/${kind}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: v.name, email: v.email, ...body }) });
      if (res.ok) return true;
      setError(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "That did not work. Try again."); return false;
    } catch { setError("No connection. Try again."); return false; } finally { setBusy(false); }
  }
  async function start() { if (await send({ step: "start" })) { setStep("code"); setCode(""); setWait(60); } }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    if (step === "details") { const p = detailsProblem(v, kind); if (p) { setError(SAY[p]); return; } await start(); return; }
    if (!/^\d{6}$/.test(code)) { setError(SAY.code); return; }
    if (await send({ step: "finish", code, password: v.password, agreed: v.agreed })) window.location.href = kind === "signup" ? "/app" : "/app/login";
  }
  return (
    <form onSubmit={submit} noValidate className="mt-8 grid gap-4">
      {step === "details" ? <>
        {kind === "signup" ? <label className={label}>Your name<input value={v.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" maxLength={80} className={field} /></label> : null}
        <label className={label}>Email<input type="email" value={v.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" className={field} /></label>
        <label className={label}>{kind === "signup" ? "Choose a password" : "New password"}<input type="password" value={v.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" className={field} /><span className="text-xs">At least 8 characters, with a letter and a number.</span></label>
        <label className={label}>Password again<input type="password" value={v.again} onChange={(e) => set("again", e.target.value)} autoComplete="new-password" className={field} /></label>
        {kind === "signup" ? <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={v.agreed} onChange={(e) => set("agreed", e.target.checked)} className="mt-0.5 size-5 shrink-0" /><span>I am 18 or older and agree to the <Link href="/terms" target="_blank" className="underline">Terms</Link> and <Link href="/privacy" target="_blank" className="underline">Privacy Policy</Link>.</span></label> : null}
      </> : <>
        <p className="text-sm text-muted">{kind === "signup" ? "We sent a 6-digit code to" : "If this email has an account, a 6-digit code is on its way to"} <b className="font-medium text-foreground">{v.email.trim()}</b>. Check Spam too.</p>
        <label className={label}>Code<input value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(null); }} inputMode="numeric" autoComplete="one-time-code" className={`${field} text-lg tracking-[0.4em]`} /></label>
      </>}
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <button type="submit" disabled={busy} className={primary}>{busy ? "Please wait..." : step === "details" ? "Send code to my email" : kind === "signup" ? "Create account" : "Change password"}</button>
      {step === "code" ? <div className="flex flex-wrap justify-between gap-3 text-sm"><button type="button" onClick={() => { setStep("details"); setError(null); }} className="min-h-11 underline">Change email</button><button type="button" disabled={busy || wait > 0} onClick={() => void start()} className="min-h-11 underline disabled:text-muted disabled:no-underline">{wait > 0 ? `Send again in ${wait}s` : "Send the code again"}</button></div> : null}
      <p className="text-sm text-muted">{kind === "signup" ? "Already have an account?" : "Remember it?"} <Link href="/app/login" className="text-foreground underline">Sign in</Link></p>
    </form>
  );
}

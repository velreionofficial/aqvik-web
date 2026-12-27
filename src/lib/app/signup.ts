/**
 * AQVIK on the web (S118): what a new account, or a new password, needs before
 * it is sent - the API's own rules (auth-flows: an email, a password of 8 with a
 * letter and a number, the 18+ and Terms tick, a 6-digit code). Pure; tested.
 */
/** The Terms a new account agrees to; the app sends the same one (features/settings/consent.ts). */
export const TERMS_VERSION = "2026-12-20";
export const emailOf = (v: unknown): string | null => { const e = typeof v === "string" ? v.trim().toLowerCase() : ""; return e.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null; };
export const passwordOk = (v: unknown): v is string => typeof v === "string" && v.length >= 8 && v.length <= 200 && /[a-zA-Z]/.test(v) && /\d/.test(v);
export const codeOk = (v: unknown): v is string => typeof v === "string" && /^\d{6}$/.test(v);
export type Problem = "name" | "email" | "password" | "same" | "terms" | "code";
export function detailsProblem(d: { name?: string; email: string; password: string; again: string; agreed?: boolean }, kind: "signup" | "reset"): Problem | null {
  if (kind === "signup" && !(d.name ?? "").trim()) return "name";
  if (!emailOf(d.email)) return "email";
  if (!passwordOk(d.password)) return "password";
  if (d.password !== d.again) return "same";
  return kind === "signup" && d.agreed !== true ? "terms" : null;
}

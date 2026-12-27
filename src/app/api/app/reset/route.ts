import { NextResponse } from "next/server";

import { callApi, sameOrigin } from "@/lib/app/server";
import { codeOk, emailOf, passwordOk } from "@/lib/app/signup";

export const dynamic = "force-dynamic";

const say = (message: string, status: number) => NextResponse.json({ message }, { status });
const refused = (r: { status: number; body: unknown }, other: string) => { const m = (r.body as { message?: unknown } | null)?.message; return say(typeof m === "string" ? m : other, r.status >= 500 ? 503 : r.status); };

/** S118: a forgotten password, for someone whose account was made here and who has no app. The API never says whether an email has an account. */
export async function POST(request: Request) {
  if (!(await sameOrigin())) return say("Refused.", 403);
  let input: Record<string, unknown>;
  try { input = (await request.json()) as Record<string, unknown>; } catch { return say("Bad request.", 400); }
  const identifier = emailOf(input?.email);
  if (!identifier) return say("Enter your email.", 400);
  if (input.step === "start") {
    const sent = await callApi("auth/reset/start", { method: "POST", body: { identifier } });
    return sent.status < 300 ? NextResponse.json({ ok: true }) : refused(sent, "The code could not be sent.");
  }
  if (!codeOk(input.code) || !passwordOk(input.password)) return say("Check the code and the password.", 400);
  const checked = await callApi("auth/reset/verify", { method: "POST", body: { identifier, code: input.code } });
  if (checked.status >= 300) return refused(checked, "The code is not right.");
  const done = await callApi("auth/reset/complete", { method: "POST", body: { identifier, password: input.password, code: input.code } });
  return done.status < 300 ? NextResponse.json({ ok: true }) : refused(done, "The password could not be changed.");
}

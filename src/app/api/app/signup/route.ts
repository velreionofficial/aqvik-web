import { NextResponse } from "next/server";

import { callApi, deviceId, sameOrigin, setSession, unwrap } from "@/lib/app/server";
import { codeOk, emailOf, passwordOk, TERMS_VERSION } from "@/lib/app/signup";

export const dynamic = "force-dynamic";

const say = (message: string, status: number) => NextResponse.json({ message }, { status });
/** The API's own sentence is written for the person; when it is a list or missing, ours is shown. */
const refused = (r: { status: number; body: unknown }, other: string) => { const m = (r.body as { message?: unknown } | null)?.message; return say(typeof m === "string" ? m : other, r.status >= 500 ? 503 : r.status); };

/** S118: a new account from the website - the app's own three calls: send the code, check it, make the account. */
export async function POST(request: Request) {
  if (!(await sameOrigin())) return say("Refused.", 403);
  let input: Record<string, unknown>;
  try { input = (await request.json()) as Record<string, unknown>; } catch { return say("Bad request.", 400); }
  const name = typeof input?.name === "string" ? input.name.trim().slice(0, 80) : ""; const identifier = emailOf(input?.email);
  if (!name || !identifier) return say("Enter your name and email.", 400);
  if (input.step === "start") {
    const sent = await callApi("auth/signup/start", { method: "POST", body: { name, identifier } });
    return sent.status < 300 ? NextResponse.json({ ok: true }) : refused(sent, "The code could not be sent.");
  }
  if (input.agreed !== true) return say("Please agree to the Terms first.", 400);
  if (!codeOk(input.code) || !passwordOk(input.password)) return say("Check the code and the password.", 400);
  const checked = await callApi("auth/signup/verify", { method: "POST", body: { identifier, code: input.code } });
  if (checked.status >= 300) return refused(checked, "The code is not right.");
  const made = await callApi("auth/signup/complete", { method: "POST", body: { name, identifier, password: input.password, code: input.code, deviceId: await deviceId(), acceptedTerms: true, termsVersion: TERMS_VERSION } });
  const data = unwrap(made.body) as { accessToken?: string; refreshToken?: string } | null;
  if (made.status >= 300 || !data?.accessToken || !data.refreshToken) return refused(made.status >= 300 ? made : { status: 502, body: null }, "The account could not be made.");
  await setSession(data.accessToken, data.refreshToken);
  return NextResponse.json({ ok: true });
}

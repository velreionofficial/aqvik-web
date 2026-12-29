import { NextResponse } from "next/server";

import { callApi, callAsUser, deviceId, sameOrigin, setSession, unwrap } from "@/lib/app/server";
import { TERMS_VERSION } from "@/lib/app/signup";

export const dynamic = "force-dynamic";

const say = (why: string, status: number) => NextResponse.json({ why }, { status });
/** The page speaks three languages, so it is told which thing went wrong and not the API's English sentence. */
const reason = (r: { status: number; body: unknown }) => (r.status === 429 ? "many" : r.status >= 500 ? "server" : /own code/.test(JSON.stringify(r.body ?? "")) ? "own" : "code");

/**
 * S148: a driver uses the code his owner sent. Signed in here already, the code joins that account, as in the app;
 * otherwise the API makes him an account that needs no email, and its tokens go into the same httpOnly cookies.
 */
export async function POST(request: Request) {
  if (!(await sameOrigin())) return say("server", 403);
  let input: Record<string, unknown>;
  try { input = (await request.json()) as Record<string, unknown>; } catch { return say("code", 400); }
  const code = typeof input?.code === "string" ? input.code : "";
  if (!/^\d{10}$/.test(code)) return say("code", 400);
  const joined = await callAsUser("driver-links/join", { method: "POST", body: { code } });
  if (joined.status < 300) return NextResponse.json({ made: false });
  if (joined.status !== 401) return say(reason(joined), joined.status);
  if (input.agreed !== true) return say("agree", 400);
  const door = await callApi("auth/driver/join", { method: "POST", body: { code, acceptedTerms: true, termsVersion: TERMS_VERSION, deviceId: await deviceId() } });
  const data = unwrap(door.body) as { accessToken?: string; refreshToken?: string } | null;
  if (door.status >= 300) return say(reason(door), door.status);
  if (!data?.accessToken || !data.refreshToken) return say("server", 502);
  await setSession(data.accessToken, data.refreshToken);
  return NextResponse.json({ made: true });
}

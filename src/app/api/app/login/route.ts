import { NextResponse } from "next/server";

import { callApi, deviceId, sameOrigin, setSession, unwrap } from "@/lib/app/server";

export const dynamic = "force-dynamic";

/** Sign in with the same email or phone and password as the app. */
export async function POST(request: Request) {
  if (!(await sameOrigin())) return NextResponse.json({ message: "Refused." }, { status: 403 });
  let input: { identifier?: unknown; password?: unknown };
  try { input = await request.json(); } catch { return NextResponse.json({ message: "Bad request." }, { status: 400 }); }
  const identifier = typeof input.identifier === "string" ? input.identifier.trim().slice(0, 320) : "";
  const password = typeof input.password === "string" ? input.password.slice(0, 200) : "";
  if (identifier.length < 3 || password.length < 1) return NextResponse.json({ message: "Enter your email or phone and password." }, { status: 400 });

  const result = await callApi("auth/login/v2", { method: "POST", body: { identifier, password, deviceId: await deviceId() } });
  const data = unwrap(result.body) as { accessToken?: string; refreshToken?: string; user?: { displayName?: string } } | null;
  if (result.status >= 300 || !data?.accessToken || !data.refreshToken) {
    // The API's own wording (wrong password, locked for a while) is safe to show; nothing else is passed on.
    const message = (result.body as { message?: unknown } | null)?.message;
    return NextResponse.json({ message: typeof message === "string" ? message : "Could not sign in." }, { status: result.status === 503 ? 503 : 401 });
  }
  await setSession(data.accessToken, data.refreshToken);
  return NextResponse.json({ ok: true, name: data.user?.displayName ?? "" });
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE, callApi, clearSession, sameOrigin } from "@/lib/app/server";

export const dynamic = "force-dynamic";

/** Sign out: the refresh token is revoked on the API, then both cookies go. */
export async function POST() {
  if (!(await sameOrigin())) return NextResponse.json({ message: "Refused." }, { status: 403 });
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value;
  const refresh = jar.get(REFRESH_COOKIE)?.value;
  if (access && refresh) {
    try { await callApi("auth/logout", { method: "POST", token: access, body: { refreshToken: refresh } }); } catch { /* cookies go anyway */ }
  }
  await clearSession();
  return NextResponse.json({ ok: true });
}

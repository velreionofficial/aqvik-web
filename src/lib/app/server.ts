/**
 * AQVIK on the web - the server side of signing in (S42).
 *
 * The browser never holds a token. Signing in goes through this site's own
 * server, which calls the AQVIK API and keeps the access and refresh tokens
 * in httpOnly, Secure, SameSite=Strict cookies scoped to /api/app - script on
 * the page cannot read them, and another site cannot send them.
 *
 * Every API call from the page goes through /api/app/proxy, which only lets
 * through the few routes the web app needs (ALLOWED below), adds the token,
 * renews it once when it has expired, and tells the API the visitor's own
 * address (proved with WEB_PROXY_SECRET) so rate limits stay per person.
 *
 * Needs, on Vercel: AQVIK_API_URL (the API's origin, no /api/v1) and
 * WEB_PROXY_SECRET (the same long random value set on the API).
 */
// Server code only: imported by route handlers under src/app/api/app.
import { cookies, headers } from "next/headers";

export const ACCESS_COOKIE = "aq_at";
export const REFRESH_COOKIE = "aq_rt";
/** This browser's own name on the person's device list, so one browser can be removed without the others. */
const DEVICE_COOKIE = "aq_did";
const COOKIE_PATH = "/api/app";
// Seconds. A little under the API's 7-day access token, so an expired token is
// never sent; the refresh then happens once, on the first call after it lapses.
const ACCESS_MAX_AGE = 6 * 24 * 60 * 60;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

export function apiBase(): string | null {
  const raw = process.env.AQVIK_API_URL?.trim();
  if (!raw || !/^https:\/\/[^\s/]+$/.test(raw.replace(/\/$/, ""))) return null;
  return `${raw.replace(/\/$/, "")}/api/v1`;
}

/** The routes the web app may reach, by method. Anything else is refused here, before the API sees it. */
const ALLOWED: Array<[string, RegExp]> = [
  ["GET", /^profile-docs$/],
  ["GET", /^profile-docs\/(_user|legacy|[a-z0-9-]{1,32})\/[a-z0-9][a-z0-9._-]{0,63}$/],
  ["PUT", /^profile-docs\/(_user|legacy|[a-z0-9-]{1,32})\/[a-z0-9][a-z0-9._-]{0,63}$/],
  ["GET", /^accounts$/],
  ["GET", /^financial-events$/],
  ["POST", /^financial-events$/],
  // S111: a new account, its name put right, and a person's name, phone or kind. A balance is never sent: only entries move it.
  ["POST", /^accounts$/],
  ["PATCH", /^accounts\/[0-9a-f-]{36}$/],
  // S113: the person's own categories, read and added.
  ["GET", /^categories$/],
  ["POST", /^categories$/],
  ["PATCH", /^merchant-khata\/parties\/[0-9a-f-]{36}$/],
  ["GET", /^merchant-khata\/parties$/],
  ["POST", /^merchant-khata\/parties$/],
  ["GET", /^merchant-khata\/parties\/[0-9a-f-]{36}\/ledger$/],
  // S45: money entries the website makes (a trip's freight, a supply bill) go in the
  // same way the phone sends its own, including credit entries that touch no account.
  ["POST", /^sync\/push$/],
  // S46: bill and receipt photos. S118: added and removed here too.
  ["PUT", /^profile-photos\/[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/],
  ["DELETE", /^profile-photos\/[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/],
  ["GET", /^profile-photos\/[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/],
  // S146: the owner's side of a driver who writes his own expenses.
  ["GET", /^driver-links$/],
  ["POST", /^driver-links$/],
  ["GET", /^driver-links\/[0-9a-f-]{36}$/],
  ["DELETE", /^driver-links\/[0-9a-f-]{36}$/],
  ["PUT", /^driver-links\/[0-9a-f-]{36}\/share$/],
  ["POST", /^driver-links\/[0-9a-f-]{36}\/entries\/[0-9a-f-]{36}\/decide$/],
  ["GET", /^driver-links\/[0-9a-f-]{36}\/entries\/[0-9a-f-]{36}\/photo$/],
  ["PUT", /^driver-links\/[0-9a-f-]{36}\/settlements\/[A-Za-z0-9_-]{1,64}$/],
  // S148: the driver's own side, at /driver. Joining has a route of its own (driver-join).
  ["GET", /^driver-links\/driving$/],
  ["PUT", /^driver-links\/[0-9a-f-]{36}\/entries\/[0-9a-f-]{36}$/],
  ["DELETE", /^driver-links\/[0-9a-f-]{36}\/entries\/[0-9a-f-]{36}$/],
  ["POST", /^driver-links\/[0-9a-f-]{36}\/settlements\/[A-Za-z0-9_-]{1,64}\/answer$/],
  ["DELETE", /^driver-links\/account$/],
  // S72: a CA opens the books a client shared - list, accept, read. Read-only: no write route exists.
  ["GET", /^team-access\/incoming$/],
  ["POST", /^team-access\/[0-9a-f-]{36}\/accept$/],
  ["GET", /^team-access\/[0-9a-f-]{36}\/books$/],
];

export function isAllowed(method: string, path: string): boolean {
  if (path.includes("..")) return false;
  return ALLOWED.some(([m, re]) => m === method && re.test(path));
}

async function visitorHeaders(): Promise<Record<string, string>> {
  const h = await headers();
  const secret = process.env.WEB_PROXY_SECRET;
  const ip = (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  if (!secret || secret.length < 16 || !/^[0-9a-fA-F:.]{1,45}$/.test(ip)) return {};
  return { "x-aqvik-proxy": secret, "x-aqvik-client-ip": ip };
}

const cookieBase = { httpOnly: true, secure: true, sameSite: "strict" as const, path: COOKIE_PATH };

export async function setSession(accessToken: string, refreshToken: string): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessToken, { ...cookieBase, maxAge: ACCESS_MAX_AGE });
  jar.set(REFRESH_COOKIE, refreshToken, { ...cookieBase, maxAge: REFRESH_MAX_AGE });
}

/** The browser's device id: made at its first sign-in and kept through signing out. */
export async function deviceId(): Promise<string> {
  const jar = await cookies();
  const kept = jar.get(DEVICE_COOKIE)?.value;
  const id = kept && /^web-[0-9a-f-]{36}$/.test(kept) ? kept : `web-${crypto.randomUUID()}`;
  jar.set(DEVICE_COOKIE, id, { ...cookieBase, maxAge: 365 * 24 * 60 * 60 });
  return id;
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, "", { ...cookieBase, maxAge: 0 });
  jar.set(REFRESH_COOKIE, "", { ...cookieBase, maxAge: 0 });
}

/** Non-GET requests must come from this site's own pages. */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

export interface ApiResult { status: number; body: unknown }

export async function callApi(path: string, init: { method: string; body?: unknown; token?: string | null; query?: string }): Promise<ApiResult> {
  const base = apiBase();
  if (!base) return { status: 503, body: { message: "The web app is not connected to AQVIK yet." } };
  const url = `${base}/${path}${init.query ? `?${init.query}` : ""}`;
  const res = await fetch(url, {
    method: init.method,
    headers: {
      "content-type": "application/json",
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
      ...(await visitorHeaders()),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  let body: unknown = null;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
}

/** The API wraps replies as { data }; take the inside when it is there. */
export const unwrap = (body: unknown): unknown =>
  body && typeof body === "object" && "data" in (body as Record<string, unknown>) ? (body as Record<string, unknown>).data : body;

/** Call the API as the signed-in person, renewing the access token once if it expired. */
export async function callAsUser(path: string, init: { method: string; body?: unknown; query?: string }): Promise<ApiResult> {
  const jar = await cookies();
  const access = jar.get(ACCESS_COOKIE)?.value ?? null;
  const refresh = jar.get(REFRESH_COOKIE)?.value ?? null;
  if (!access && !refresh) return { status: 401, body: { message: "Please sign in." } };
  let result = access ? await callApi(path, { ...init, token: access }) : { status: 401, body: null };
  if (result.status === 401 && refresh) {
    const renewed = await callApi("auth/refresh", { method: "POST", body: { refreshToken: refresh } });
    const tokens = unwrap(renewed.body) as { accessToken?: string; refreshToken?: string } | null;
    if (renewed.status < 300 && tokens?.accessToken && tokens.refreshToken) {
      await setSession(tokens.accessToken, tokens.refreshToken);
      result = await callApi(path, { ...init, token: tokens.accessToken });
    } else {
      await clearSession();
      return { status: 401, body: { message: "Please sign in again." } };
    }
  }
  return result;
}

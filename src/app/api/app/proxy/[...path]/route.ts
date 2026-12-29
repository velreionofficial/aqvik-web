import { NextResponse } from "next/server";

import { callAsUser, isAllowed, sameOrigin, unwrap } from "@/lib/app/server";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: Request, ctx: Ctx, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE") {
  const { path } = await ctx.params;
  const joined = (path ?? []).map((p) => decodeURIComponent(p)).join("/");
  if (!isAllowed(method, joined)) return NextResponse.json({ message: "Not available on the web." }, { status: 404 });
  if (method !== "GET" && !(await sameOrigin())) return NextResponse.json({ message: "Refused." }, { status: 403 });
  let body: unknown;
  if (method !== "GET") {
    const text = await request.text();
    // A photo is let through at the size the page shrinks it to; everything else stays small.
    if (text.length > (/^(profile-photos\/|driver-links\/[^/]+\/entries\/[^/]+$)/.test(joined) ? 3_000_000 : 950_000)) return NextResponse.json({ message: "Too large." }, { status: 413 });
    try { body = text ? JSON.parse(text) : undefined; } catch { return NextResponse.json({ message: "Bad request." }, { status: 400 }); }
  }
  const query = new URL(request.url).searchParams.toString();
  const result = await callAsUser(joined, { method, body, query: query || undefined });
  // A conflict keeps its body (the current copy) so the page can merge.
  const out = result.status === 409 ? result.body : result.status < 300 ? unwrap(result.body) : { message: (result.body as { message?: unknown } | null)?.message ?? "Request failed." };
  return NextResponse.json(out ?? null, { status: result.status, headers: { "cache-control": "no-store" } });
}

export const GET = (request: Request, ctx: Ctx) => handle(request, ctx, "GET");
export const POST = (request: Request, ctx: Ctx) => handle(request, ctx, "POST");
export const PUT = (request: Request, ctx: Ctx) => handle(request, ctx, "PUT");
export const DELETE = (request: Request, ctx: Ctx) => handle(request, ctx, "DELETE");
export const PATCH = (request: Request, ctx: Ctx) => handle(request, ctx, "PATCH");

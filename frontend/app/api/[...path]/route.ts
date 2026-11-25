/**
 * Same-origin proxy to the FastAPI backend (ARCHITECTURE.md, Review decisions).
 * The browser only ever talks to this origin, so the session cookie stays first-party.
 * No logic and no secrets live here: API_URL is server-only and never sent to the browser.
 */
import type { NextRequest } from "next/server";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";
const PASS_REQ = ["content-type", "cookie", "accept"];
const PASS_RES = ["content-type", "set-cookie", "clear-site-data", "cache-control"];

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }): Promise<Response> {
  const { path } = await ctx.params;
  const target = `${API_URL}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const headers = new Headers();
  for (const h of PASS_REQ) {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  }
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) headers.set("x-forwarded-for", fwd);
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: ["GET", "HEAD"].includes(req.method) ? undefined : await req.arrayBuffer(),
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return Response.json({ code: "api_unreachable", message: "We can't reach Rootline right now. Check your connection and try again." }, { status: 503 });
  }
  const out = new Headers();
  for (const h of PASS_RES) {
    if (h === "set-cookie") {
      for (const c of upstream.headers.getSetCookie()) out.append("set-cookie", c);
    } else {
      const v = upstream.headers.get(h);
      if (v) out.set(h, v);
    }
  }
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: out });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const DELETE = forward;
export const dynamic = "force-dynamic";

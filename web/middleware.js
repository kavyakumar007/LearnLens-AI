import { rewrite, next } from "@vercel/functions";
import pilot from "./pilot.json" with { type: "json" };
export const config = { matcher: "/api/:path*" };

export default async function middleware(req) {
  if (process.env.VITE_API_ORIGIN || !pilot.url) return next();
  const url = new URL(req.url);
  const offline = () =>
    Response.json(
      { detail: "Study session offline. Try again at the scheduled time." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  if (
    !url.pathname.startsWith("/api/v1/") ||
    process.env.VERCEL_ENV === "preview"
  )
    return offline();
  try {
    const r = await fetch(pilot.url + "/rest/v1/rpc/pilot_route", {
      method: "POST",
      headers: { apikey: pilot.key, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return offline();
    const origin = await r.json();
    if (
      typeof origin !== "string" ||
      !/^https:\/\/[a-z0-9-]{1,63}\.trycloudflare\.com$/.test(origin)
    )
      return offline();
    return rewrite(new URL(url.pathname + url.search, origin));
  } catch {
    return offline();
  }
}

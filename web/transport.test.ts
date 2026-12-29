import { it, expect, vi, afterEach } from "vitest";
import { send } from "./transport";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("retries a DNS rejection once the tunnel resolves", async () => {
  const f = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, {
        status: 502,
        headers: { "x-vercel-error": "DNS_HOSTNAME_NOT_FOUND" },
      }),
    )
    .mockResolvedValueOnce(new Response("ok"));
  vi.stubGlobal("fetch", f);
  expect(
    (await send("/api/v1/test", { method: "POST", body: "hello" })).status,
  ).toBe(200);
  expect(f).toHaveBeenCalledTimes(2);
});
it("does not replay an ambiguous server error", async () => {
  const f = vi.fn().mockResolvedValue(new Response(null, { status: 502 }));
  vi.stubGlobal("fetch", f);
  expect((await send("/api/v1/test", { method: "POST" })).status).toBe(502);
  expect(f).toHaveBeenCalledTimes(1);
});

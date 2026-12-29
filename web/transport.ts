export function dnsFailure(status: number, reason: string | null) {
  return status === 502 && reason === "DNS_HOSTNAME_NOT_FOUND";
}
// Only retry an explicit pre-connect DNS failure. A generic 502 may follow a committed write.
export async function send(url: string, options: RequestInit) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url, options);
    if (!dnsFailure(r.status, r.headers.get("x-vercel-error")) || attempt === 3)
      return r;
    await r.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    options.signal?.throwIfAborted();
  }
}

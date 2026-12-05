const maxBytes = 1024 * 1024;

function reply(status: number, headers = new Headers()) {
  headers.set("Cache-Control", "no-store");
  return new Response(null, { status, headers });
}

async function readEnvelope(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

export async function handleMonitoring(
  request: Request,
  config: { origin: string; dsn: string } | null,
  forward: typeof fetch = fetch,
) {
  if (!config || new URL(request.url).origin !== config.origin) return reply(404);
  if (request.method !== "POST") return reply(405, new Headers({ Allow: "POST" }));
  const origin = request.headers.get("Origin");
  if (origin !== null && origin !== config.origin) return reply(403);
  if (!request.body) return reply(400);
  if (Number(request.headers.get("Content-Length")) > maxBytes) return reply(413);
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const data = await readEnvelope(request);
    if (!data) return reply(413);
    bytes = data;
    const newline = bytes.indexOf(10);
    if (newline < 1) return reply(400);
    const header: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(0, newline)));
    if (!header || typeof header !== "object" || !("dsn" in header)) return reply(400);
    if (header.dsn !== config.dsn) return reply(403);
  } catch {
    return reply(400);
  }
  const dsn = new URL(config.dsn);
  const endpoint = new URL(`/api${dsn.pathname}/envelope/`, dsn.origin);
  endpoint.searchParams.set("sentry_key", dsn.username);
  endpoint.searchParams.set("sentry_version", "7");
  const timeout = AbortSignal.timeout(5000);
  try {
    const upstream = await forward(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: bytes,
      redirect: "manual",
      signal: timeout,
    });
    const headers = new Headers();
    for (const name of ["Retry-After", "X-Sentry-Rate-Limits"]) {
      const value = upstream.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    return reply(upstream.status, headers);
  } catch {
    return reply(timeout.aborted ? 504 : 502);
  }
}

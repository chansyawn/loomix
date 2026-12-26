import type { IncomingMessage, ServerResponse } from "node:http";
import { pipeline } from "node:stream/promises";
import { parseReleaseBase } from "@loomix/resources/release";
import { publicResource, singleByteRange } from "./local-resource-server.ts";

function videoRequestHeaders({ range, "if-range": ifRange }: IncomingMessage["headers"]) {
  const headers: Record<string, string> = { "Accept-Encoding": "identity" };
  if (range && singleByteRange.test(range)) {
    headers.Range = range;
    if (typeof ifRange === "string") headers["If-Range"] = ifRange;
  }
  return headers;
}

function forwardVideoHeaders(upstream: Response, response: ServerResponse) {
  for (const name of ["accept-ranges", "content-range", "etag", "last-modified"]) {
    const value = upstream.headers.get(name);
    if (value) response.setHeader(name, value);
  }
  const length = upstream.headers.get("content-length");
  const encoding = upstream.headers.get("content-encoding");
  if (upstream.status === 416) response.setHeader("Content-Length", 0);
  else if (length && (!encoding || encoding === "identity"))
    response.setHeader("Content-Length", length);
}

export function resourceProxy(baseUrl: string, request: typeof fetch = fetch) {
  const base = parseReleaseBase(baseUrl);
  if (base.origin !== "https://assets.loomix.fun") throw new Error("开发代理仅支持本站资源域名");
  return async (incoming: IncomingMessage, response: ServerResponse, next: () => void) => {
    if (!incoming.url?.startsWith("/resources/")) return next();
    const method = incoming.method;
    if (method !== "GET" && method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const key = incoming.url.slice("/resources/".length).split("?")[0]!;
    const resource = publicResource(key);
    if (!resource) {
      response.writeHead(404).end();
      return;
    }
    const video = resource.contentType === "video/mp4";
    const target = new URL(resource.publishedPath, base);
    try {
      const upstream = await request(target, {
        method,
        ...(video && { headers: videoRequestHeaders(incoming.headers) }),
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
      if (video && (upstream.ok || upstream.status === 416))
        forwardVideoHeaders(upstream, response);
      if (!upstream.ok) {
        await upstream.body?.cancel();
        response.writeHead(upstream.status).end();
        return;
      }
      response.writeHead(upstream.status, {
        "Content-Type": resource.contentType,
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      if (method === "HEAD" || !upstream.body) response.end();
      else await pipeline(upstream.body, response);
    } catch {
      if (!response.headersSent) response.writeHead(502).end();
      else response.destroy();
    }
  };
}

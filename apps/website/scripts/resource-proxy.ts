import type { IncomingMessage, ServerResponse } from "node:http";
import { pipeline } from "node:stream/promises";
import { sharedImagePath } from "@loomix/schema/assets";
import { parseReleaseBase } from "@loomix/resources/release";
import { isResourcePath } from "./local-resource-server.ts";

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
    if (!isResourcePath(key)) {
      response.writeHead(404).end();
      return;
    }
    const image = key.startsWith("assets/");
    const target = new URL(image ? sharedImagePath(key) : key, base);
    try {
      const upstream = await request(target, {
        method,
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
      if (!upstream.ok) {
        await upstream.body?.cancel();
        response.writeHead(upstream.status).end();
        return;
      }
      response.writeHead(200, {
        "Content-Type": image ? "image/webp" : "application/json; charset=utf-8",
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

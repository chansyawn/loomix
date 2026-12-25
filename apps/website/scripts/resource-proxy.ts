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
    const video = key.startsWith("videos/");
    const target = new URL(image ? sharedImagePath(key) : video ? "/" + key : key, base);
    const range = video && method === "GET" && incoming.headers.range;
    try {
      const upstream = await request(target, {
        method,
        ...(range && { headers: { Range: range } }),
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
      if (video && (upstream.ok || upstream.status === 416)) {
        for (const name of ["Accept-Ranges", "Content-Range", "Content-Length"]) {
          const value = upstream.headers.get(name);
          if (value && (upstream.ok || name !== "Content-Length")) response.setHeader(name, value);
        }
      }
      if (!upstream.ok) {
        await upstream.body?.cancel();
        response.writeHead(upstream.status).end();
        return;
      }
      response.writeHead(upstream.status, {
        "Content-Type": video
          ? "video/mp4"
          : image
            ? "image/webp"
            : "application/json; charset=utf-8",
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

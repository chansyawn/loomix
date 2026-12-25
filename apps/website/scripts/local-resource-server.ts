import {
  VideoFileSchema,
  WEBSITE_IMAGE_INDEX_FILE,
  isViewFile,
  isLocalizedResourceDocument,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
} from "@loomix/schema/website-resources";
import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";

const documentPaths = new Set([
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_IMAGE_INDEX_FILE,
]);

export function isResourcePath(key: string) {
  return (
    documentPaths.has(key) ||
    isViewFile(key) ||
    VideoFileSchema.safeParse(key).success ||
    isLocalizedResourceDocument(key) ||
    /^assets\/[a-f0-9]{64}\.webp$/.test(key)
  );
}

function byteRange(value: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/iu.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end ? { start, end } : null;
}

async function serveResource(
  request: IncomingMessage,
  response: ServerResponse,
  directory: string,
): Promise<void> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  let pathname: string;
  try {
    pathname = decodeURIComponent((request.url ?? "").split("?")[0]);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const relativePath = pathname.slice("/resources/".length);
  const version = /^releases\/([a-f0-9]{64})\/(.+)$/.exec(relativePath);
  const key = version?.[2] ?? relativePath;
  if (!isResourcePath(key)) {
    response.writeHead(404).end();
    return;
  }
  let file: string;
  let size: number;
  try {
    const base = await realpath(directory);
    file = await realpath(path.join(base, version ? `releases/${version[1]}/${key}` : key));
    const relative = path.relative(base, file);
    const info = await stat(file);
    if (path.isAbsolute(relative) || relative.startsWith(`..${path.sep}`) || !info.isFile()) {
      response.writeHead(404).end();
      return;
    }
    size = info.size;
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")
    ) {
      response.writeHead(404).end();
      return;
    }
    throw error;
  }
  const video = key.startsWith("videos/");
  const requested = video && request.method === "GET" && request.headers.range;
  const range = requested ? byteRange(requested, size) : null;
  if (video) response.setHeader("Accept-Ranges", "bytes");
  if (requested && !range) {
    response.writeHead(416, { "Content-Range": `bytes */${size}`, "Content-Length": 0 }).end();
    return;
  }
  if (range) response.setHeader("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  response.writeHead(range ? 206 : 200, {
    "Content-Type": video
      ? "video/mp4"
      : key.endsWith(".json")
        ? "application/json; charset=utf-8"
        : "image/webp",
    "Content-Length": range ? range.end - range.start + 1 : size,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  if (request.method === "HEAD") response.end();
  else await pipeline(createReadStream(file, range ?? undefined), response);
}

export function localResourceMiddleware(
  directory: string,
): (request: IncomingMessage, response: ServerResponse, next: (error?: unknown) => void) => void {
  return (request, response, next) => {
    if (!request.url?.startsWith("/resources/")) {
      next();
      return;
    }
    void serveResource(request, response, directory).catch((error: unknown) => {
      if (!response.destroyed) next(error);
    });
  };
}

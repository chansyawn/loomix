import { sharedAssetPath } from "@loomix/schema/assets";
import {
  WEBSITE_IMAGE_INDEX_FILE,
  isViewFile,
  isLocalizedResourceDocument,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
} from "@loomix/schema/website-resources";
import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";

const documentPaths = new Set([
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_IMAGE_INDEX_FILE,
]);

export function publicResource(key: string) {
  if (key.startsWith("assets/")) {
    try {
      return {
        publishedPath: sharedAssetPath(key),
        contentType: key.endsWith(".mp4") ? "video/mp4" : "image/webp",
      };
    } catch {
      return;
    }
  }
  if (documentPaths.has(key) || isViewFile(key) || isLocalizedResourceDocument(key))
    return { publishedPath: key, contentType: "application/json; charset=utf-8" };
}

export const singleByteRange = /^bytes=(?:(\d+)-(\d*)|-(\d+))$/i;

function byteRange(header: string, size: number) {
  const match = singleByteRange.exec(header);
  if (!match) return;
  const [, first, last, suffix] = match;
  const start = suffix ? Math.max(0, size - Number(suffix)) : Number(first);
  const end = last ? Math.min(Number(last), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}

async function localResourceFile(directory: string, relativePath: string) {
  const key = relativePath.replace(/^releases\/[a-f0-9]{64}\//, "");
  const resource = publicResource(key);
  if (!resource) return;
  try {
    const expected = path.join(await realpath(directory), relativePath);
    const file = await realpath(expected);
    // 资源包不允许符号链接，避免公开路径指向包内的私有文件或其他版本。
    if (file !== expected) return;
    const info = await stat(file);
    if (info.isFile()) return { file, size: info.size, contentType: resource.contentType };
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")
    )
      return;
    throw error;
  }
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
  const resource = await localResourceFile(directory, pathname.slice("/resources/".length));
  if (!resource) {
    response.writeHead(404).end();
    return;
  }
  const { file, size, contentType } = resource;
  const video = contentType === "video/mp4";
  // 本地服务没有可比对的实体标签或修改时间，If-Range 按未命中返回完整文件。
  const range =
    video && request.headers.range && !request.headers["if-range"]
      ? byteRange(request.headers.range, size)
      : undefined;
  const headers = {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    ...(video && { "Accept-Ranges": "bytes" }),
  };
  if (range === null) {
    response
      .writeHead(416, {
        ...headers,
        "Content-Length": 0,
        "Content-Range": `bytes */${size}`,
      })
      .end();
    return;
  }
  response.writeHead(range ? 206 : 200, {
    ...headers,
    "Content-Length": range ? range.end - range.start + 1 : size,
    ...(range && { "Content-Range": `bytes ${range.start}-${range.end}/${size}` }),
  });
  if (request.method === "HEAD") response.end();
  else await pipeline(createReadStream(file, range), response);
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

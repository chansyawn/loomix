import { createHash } from "node:crypto";
import { lstat, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { ReleaseStore } from "@loomix/resources/store";

const mimeTypes: Record<string, string> = {
  js: "text/javascript",
  css: "text/css",
  woff2: "font/woff2",
  webp: "image/webp",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  avif: "image/avif",
};
const immutable = "public, max-age=31536000, immutable";
export const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export async function webAssetManifest(directory: string) {
  if (!(await lstat(directory)).isDirectory()) throw new Error("Expected assets directory");
  const files = [];
  for (const name of (await readdir(directory)).sort()) {
    const extension = path.extname(name).slice(1);
    const type = mimeTypes[extension];
    if (
      !Object.hasOwn(mimeTypes, extension) ||
      !/^[\w.-]+-[\w-]+\.[a-z0-9]+$/.test(name) ||
      name.startsWith(".")
    )
      throw new Error(`Unexpected web asset: ${name}`);
    const file = path.join(directory, name);
    if (!(await lstat(file)).isFile()) throw new Error(`Expected regular file: ${name}`);
    const bytes = await readFile(file);
    files.push({ name, size: bytes.length, sha256: digest(bytes), type });
  }
  if (!files.some((file) => file.type === "text/javascript")) throw new Error("Missing JS");
  return files;
}

export async function uploadWebAssets(
  directory: string,
  build: { prefix: string; base: string },
  store: ReleaseStore,
  origin: string,
  request: typeof fetch = fetch,
) {
  const files = await webAssetManifest(directory);
  const checked = new Set<string>();
  for (const file of files) {
    const key = `${build.prefix}assets/${file.name}`;
    const bytes = await readFile(path.join(directory, file.name));
    if (digest(bytes) !== file.sha256) throw new Error(`Web asset changed: ${file.name}`);
    await store.tryReserve(key, bytes, file.type, file.sha256, immutable);
    await store.verify(key, file.size, file.sha256, {
      contentType: file.type,
      cacheControl: immutable,
    });
    const group = /^index-.*\.js$/.test(file.name) ? "entry" : file.type;
    if (checked.has(group)) continue;
    const url = `${build.base}assets/${file.name}`;
    const head = await request(url, {
      method: "HEAD",
      headers: { Origin: origin },
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (!head.ok || ![origin, "*"].includes(head.headers.get("access-control-allow-origin") ?? ""))
      throw new Error(`Public web asset HEAD failed: ${file.name}`);
    const response = await request(url, {
      headers: { Origin: origin },
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (
      !response.ok ||
      ![origin, "*"].includes(response.headers.get("access-control-allow-origin") ?? "") ||
      response.headers.get("content-type")?.split(";")[0] !== file.type ||
      digest(new Uint8Array(await response.arrayBuffer())) !== file.sha256
    )
      throw new Error(`Public web asset verification failed: ${file.name}`);
    checked.add(group);
  }
  const marker = Buffer.from(JSON.stringify({ files }));
  const key = `${build.prefix}_complete.json`;
  await store.tryReserve(key, marker, "application/json", digest(marker), "no-store");
  await store.verify(key, marker.length, digest(marker), {
    contentType: "application/json",
    cacheControl: "no-store",
  });
}

import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { forEachResource } from "./concurrency.ts";
import { createViewVerifier } from "./views.ts";
import { sharedImagePath } from "@loomix/schema/assets";
import { ReleaseIdSchema, ReleaseMarkerSchema, type ReleaseMarker } from "@loomix/schema/release";
import {
  assembleWebsiteResources,
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WebsiteResourceManifestSchema,
  type WebsiteResourceManifest,
  type WebsiteResourceDocumentType,
  type WebsiteResources,
} from "@loomix/schema/website-resources";

export const immutableCacheControl = "public, max-age=31536000, immutable";
class MissingResourceError extends Error {}
class RetryableResourceError extends Error {}

const retryableStatuses = new Set([408, 429, 500, 502, 503, 504]);
const retryableNetworkCodes = new Set([
  "EAI_AGAIN",
  "ENOTFOUND",
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
]);

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function parseReleaseBase(value: string): URL {
  const base = new URL(value);
  const match = /^\/releases\/([^/]+)\/$/.exec(base.pathname);
  if (
    base.protocol !== "https:" ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    !match
  )
    throw new Error("Resource base must be an HTTPS URL ending in /releases/<release-id>/");
  ReleaseIdSchema.parse(match[1]);
  return base;
}

async function requestResource(
  url: URL,
  request: typeof fetch,
  origin: string,
  cache?: RequestCache,
): Promise<{ headers: Headers; bytes: Buffer }> {
  for (let attempt = 0; ; attempt++) {
    const signal = AbortSignal.timeout(30_000);
    try {
      const response = await request(url, {
        signal,
        headers: { Origin: origin },
        cache,
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        const message = `Resource ${url.pathname} returned HTTP ${response.status}`;
        if (response.status === 404) throw new MissingResourceError(message);
        if (retryableStatuses.has(response.status)) throw new RetryableResourceError(message);
        throw new Error(message);
      }
      const allowedOrigin = response.headers.get("access-control-allow-origin");
      if (allowedOrigin !== "*" && allowedOrigin !== origin) {
        await response.body?.cancel().catch(() => {});
        throw new Error(`Resource ${url.pathname} is missing website CORS access`);
      }
      return { headers: response.headers, bytes: Buffer.from(await response.arrayBuffer()) };
    } catch (error) {
      if (attempt === 2 || !isRetryableRequestError(error, signal)) throw error;
      await delay(250 * 2 ** attempt + Math.random() * 150);
    }
  }
}

function isRetryableRequestError(error: unknown, signal: AbortSignal): boolean {
  if (error instanceof RetryableResourceError) return true;
  if (!(error instanceof Error)) return false;
  if (signal.aborted && (error === signal.reason || error.name === "AbortError")) return true;
  const failure: unknown = error.cause ?? error;
  return (
    typeof failure === "object" &&
    failure !== null &&
    "code" in failure &&
    typeof failure.code === "string" &&
    retryableNetworkCodes.has(failure.code)
  );
}

export async function verifyPublishedMarker(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
): Promise<ReleaseMarker> {
  const base = parseReleaseBase(value);
  const { headers, bytes } = await requestResource(
    new URL("_complete.json", base),
    request,
    origin,
    "no-store",
  );
  if (
    !headers
      .get("cache-control")
      ?.split(",")
      .some((value) => value.trim() === "no-store") ||
    /^(HIT|STALE|UPDATING)$/i.test(headers.get("cf-cache-status") ?? "")
  )
    throw new Error("Resource release marker must bypass caches");
  const marker = ReleaseMarkerSchema.parse(JSON.parse(bytes.toString("utf8")));
  if (base.pathname !== `/releases/${marker.release}/`)
    throw new Error("Resource release marker does not match the configured URL");
  return marker;
}

async function readManifest(
  value: string,
  marker: ReleaseMarker,
  request: typeof fetch,
  origin: string,
): Promise<unknown> {
  const { bytes } = await requestResource(
    new URL(WEBSITE_RESOURCE_MANIFEST_FILE, parseReleaseBase(value)),
    request,
    origin,
  );
  if (sha256(bytes) !== marker.manifestSha256)
    throw new Error("Website resource manifest SHA-256 mismatch");
  return JSON.parse(bytes.toString("utf8"));
}

export async function matchingPublishedRelease(
  value: string,
  local: WebsiteResourceManifest,
  request: typeof fetch = fetch,
) {
  const origin = "https://loomix.fun";
  let marker: ReleaseMarker;
  try {
    marker = await verifyPublishedMarker(value, request, origin);
  } catch (cause) {
    if (cause instanceof MissingResourceError) return null;
    throw cause;
  }
  const raw = await readManifest(value, marker, request, origin);
  const { formatVersion } = z.object({ formatVersion: z.number().int().positive() }).parse(raw);
  if (formatVersion !== local.formatVersion) return null;
  const remote = WebsiteResourceManifestSchema.parse(raw);
  if (remote.locale !== local.locale) return null;
  const matches = local.files.every((file) =>
    remote.files.some(
      (other) =>
        other.kind === file.kind && other.sha256 === file.sha256 && other.bytes === file.bytes,
    ),
  );
  const remoteViews = new Map(remote.views?.files.map((file) => [file.path, file]));
  const localViews = local.views?.files ?? [];
  const viewsMatch =
    remoteViews.size === localViews.length &&
    localViews.every(({ path, sha256, bytes }) => {
      const other = remoteViews.get(path);
      return other?.sha256 === sha256 && other.bytes === bytes;
    });
  return matches &&
    viewsMatch &&
    remote.views?.formatVersion === local.views?.formatVersion &&
    remote.views?.imageInventory.sha256 === local.views?.imageInventory.sha256 &&
    remote.views?.imageInventory.bytes === local.views?.imageInventory.bytes &&
    (!local.views || remote.source.gameVersion === local.source.gameVersion)
    ? marker
    : null;
}

export async function verifyPublishedManifest(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  expectedMarker?: ReleaseMarker,
) {
  const marker = await verifyPublishedMarker(value, request, origin);
  if (
    expectedMarker &&
    (marker.release !== expectedMarker.release ||
      marker.manifestSha256 !== expectedMarker.manifestSha256)
  )
    throw new Error("Remote release does not match the expected completion marker");
  const manifest = WebsiteResourceManifestSchema.parse(
    await readManifest(value, marker, request, origin),
  );
  return { marker, manifest };
}

export async function downloadRelease(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  expectedMarker?: ReleaseMarker,
): Promise<WebsiteResources> {
  const base = parseReleaseBase(value);
  const fetchFile = async (name: string): Promise<Buffer> =>
    (await requestResource(new URL(name, base), request, origin)).bytes;
  const { manifest } = await verifyPublishedManifest(value, request, origin, expectedMarker);
  const documents = new Map<WebsiteResourceDocumentType, unknown>();
  await Promise.all(
    manifest.files.map(async (file) => {
      const bytes = await fetchFile(file.path);
      if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256)
        throw new Error(`Document SHA-256 or size mismatch: ${file.path}`);
      documents.set(file.kind, JSON.parse(bytes.toString("utf8")));
    }),
  );
  const resources = assembleWebsiteResources(manifest, documents);
  if (manifest.views) {
    const verifier = createViewVerifier(resources, await fetchFile(WEBSITE_IMAGE_INVENTORY_FILE));
    await forEachResource(
      manifest.views.files,
      async (file) => verifier.verify(file, await fetchFile(file.path)),
      48,
    );
    verifier.finish();
  }
  const image = resources.imageIndex.images[0];
  if (image) {
    const { headers, bytes } = await requestResource(
      new URL(sharedImagePath(image.file), base),
      request,
      origin,
    );
    const cache = headers
      .get("cache-control")
      ?.split(",")
      .map((value) => value.trim());
    if (
      headers.get("content-type") !== "image/webp" ||
      !cache?.includes("immutable") ||
      !cache.includes("max-age=31536000") ||
      bytes.length !== image.bytes ||
      sha256(bytes) !== image.sha256
    )
      throw new Error(`Public image verification failed: ${image.file}`);
  }
  return resources;
}

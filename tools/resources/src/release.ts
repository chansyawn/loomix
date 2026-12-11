import { setTimeout as delay } from "node:timers/promises";
import { forEachConcurrent } from "./concurrency.ts";
import { createViewVerifier, readImageInventory, verifyViewDocument } from "./views.ts";
import { sha256 } from "./files.ts";
import { readWebsiteDocuments } from "./load.ts";
import { sharedImageKey } from "@loomix/schema/assets";
import { ReleaseIdSchema, ReleaseMarkerSchema, type ReleaseMarker } from "@loomix/schema/release";
import {
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WEBSITE_SEARCH_INDEX_FILE,
  viewFile,
  type WebsiteFileDigest,
  WebsiteResourceManifestSchema,
} from "@loomix/schema/website-resources";

export const immutableCacheControl = "public, max-age=31536000, immutable";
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

export async function verifyPublishedManifest(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  expectedManifestSha256?: string,
) {
  const marker = await verifyPublishedMarker(value, request, origin);
  if (expectedManifestSha256 !== undefined && marker.manifestSha256 !== expectedManifestSha256)
    throw new Error("Remote release manifest SHA-256 does not match the expected binding");
  const { bytes } = await requestResource(
    new URL(WEBSITE_RESOURCE_MANIFEST_FILE, parseReleaseBase(value)),
    request,
    origin,
  );
  if (sha256(bytes) !== marker.manifestSha256)
    throw new Error("Website resource manifest SHA-256 mismatch");
  const manifest = WebsiteResourceManifestSchema.parse(JSON.parse(bytes.toString("utf8")));
  return { marker, manifest };
}

async function verifyPublicImage(
  base: URL,
  image: WebsiteFileDigest,
  request: typeof fetch,
  origin: string,
) {
  const { headers, bytes } = await requestResource(
    new URL(`/${sharedImageKey(image.sha256)}`, base),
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
    throw new Error(`Public image verification failed: ${image.sha256}`);
}

export async function verifyPublishedRelease(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  expectedManifestSha256?: string,
) {
  const base = parseReleaseBase(value);
  const fetchFile = async (name: string): Promise<Buffer> =>
    (await requestResource(new URL(name, base), request, origin)).bytes;
  const release = await verifyPublishedManifest(value, request, origin, expectedManifestSha256);
  const { manifest } = release;
  const [{ resources }, inventoryBytes] = await Promise.all([
    readWebsiteDocuments(manifest, fetchFile),
    fetchFile(WEBSITE_IMAGE_INVENTORY_FILE),
  ]);
  const { verify, images } = createViewVerifier(resources, inventoryBytes);
  await forEachConcurrent(manifest.views.files, 48, async (file) =>
    verify(file, await fetchFile(file.path)),
  );
  const image = images.values().next().value;
  if (image) await verifyPublicImage(base, image, request, origin);
  return { ...release, resources };
}

export async function verifyPublishedSamples(
  value: string,
  request: typeof fetch,
  origin: string,
  expectedManifestSha256: string,
) {
  const base = parseReleaseBase(value);
  const fetchFile = async (name: string) =>
    (await requestResource(new URL(name, base), request, origin)).bytes;
  const release = await verifyPublishedManifest(value, request, origin, expectedManifestSha256);
  const { manifest } = release;
  const listPath = viewFile(manifest.locale, "lists/plants/items");
  const listFile = manifest.views.files.find(({ path }) => path === listPath);
  if (!listFile) throw new Error(`缺少网站资料文档：${listPath}`);
  const detailFile = manifest.views.files
    .filter(({ path }) => path.startsWith(`${manifest.locale}/details/catalog/`))
    .sort((left, right) => (left.path < right.path ? -1 : 1))[0];
  const [list, detail, searchBytes, inventoryBytes] = await Promise.all([
    fetchFile(listFile.path).then((bytes) => verifyViewDocument(manifest.locale, listFile, bytes)),
    detailFile &&
      fetchFile(detailFile.path).then((bytes) =>
        verifyViewDocument(manifest.locale, detailFile, bytes),
      ),
    fetchFile(WEBSITE_SEARCH_INDEX_FILE),
    fetchFile(WEBSITE_IMAGE_INVENTORY_FILE),
  ]);
  if (
    searchBytes.length !== manifest.searchIndex.bytes ||
    sha256(searchBytes) !== manifest.searchIndex.sha256
  )
    throw new Error(`Document SHA-256 or size mismatch: ${WEBSITE_SEARCH_INDEX_FILE}`);
  const images = readImageInventory(manifest.views.imageInventory, inventoryBytes);
  const reference = detail?.images[0] ?? list.images[0];
  const image = reference ? images.get(reference.sha256) : images.values().next().value;
  if (reference && (!image || image.width !== reference.width || image.height !== reference.height))
    throw new Error(`网站图片库存元数据不符：${reference.sha256}`);
  if (image) await verifyPublicImage(base, image, request, origin);
  return release;
}

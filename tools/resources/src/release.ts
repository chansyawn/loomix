import { setTimeout as delay } from "node:timers/promises";
import { transferFiles, transferPolicy, type ReportProgress } from "./transfer.ts";
import {
  createViewVerifier,
  readImageInventory,
  readVideoInventory,
  verifyViewDocument,
} from "./views.ts";
import { sha256 } from "./files.ts";
import { readWebsiteDocuments } from "./load.ts";
import {
  SHARED_IMAGE_PREFIX,
  SHARED_VIDEO_PREFIX,
  sharedImageKey,
  sharedVideoKey,
} from "@loomix/schema/assets";
import { ReleaseIdSchema, ReleaseMarkerSchema } from "@loomix/schema/release";
import {
  WEBSITE_IMAGE_INVENTORY_FILE,
  WEBSITE_VIDEO_INVENTORY_FILE,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  SearchIndexSchema,
  searchIndexFile,
  websiteViewLocales,
  viewFile,
  type WebsiteFileDigest,
  WebsiteResourceManifestSchema,
} from "@loomix/schema/website-resources";

export const immutableCacheControl = "public, max-age=31536000, immutable";
export const sharedMedia = {
  images: { prefix: SHARED_IMAGE_PREFIX, key: sharedImageKey, contentType: "image/webp" },
  videos: { prefix: SHARED_VIDEO_PREFIX, key: sharedVideoKey, contentType: "video/mp4" },
} as const;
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
  report?: ReportProgress,
  range?: string,
) {
  for (let attempt = 0; ; attempt++) {
    const signal = AbortSignal.timeout(transferPolicy.publicTimeout);
    try {
      const response = await request(url, {
        signal,
        headers: { Origin: origin, ...(range && { Range: range }) },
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
      return {
        status: response.status,
        headers: response.headers,
        bytes: Buffer.from(await response.arrayBuffer()),
      };
    } catch (error) {
      const detail =
        error instanceof Error &&
        error.cause &&
        typeof error.cause === "object" &&
        "code" in error.cause
          ? `${error} (${String(error.cause.code)})`
          : String(error);
      if (attempt + 1 >= transferPolicy.publicAttempts || !isRetryableRequestError(error, signal)) {
        if (detail.includes(url.pathname)) throw error;
        throw new Error(`${url.pathname}：${detail}`, { cause: error });
      }
      report?.({ phase: "retry", key: url.pathname, retries: 1, error: detail });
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

export async function readPublishedDocument(base: string, path: string) {
  return (await requestResource(new URL(path, parseReleaseBase(base)), fetch, "https://loomix.fun"))
    .bytes;
}

async function verifyPublishedMarker(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  report?: ReportProgress,
) {
  const base = parseReleaseBase(value);
  const { headers, bytes } = await requestResource(
    new URL("_complete.json", base),
    request,
    origin,
    "no-store",
    report,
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
  const modified = Date.parse(headers.get("last-modified") ?? "");
  return {
    marker,
    publishedAt: Number.isFinite(modified) ? new Date(modified).toISOString() : undefined,
  };
}

export async function verifyPublishedManifest(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  expectedManifestSha256?: string,
  report?: ReportProgress,
) {
  report?.({ phase: "manifest" });
  const { marker, publishedAt } = await verifyPublishedMarker(value, request, origin, report);
  if (expectedManifestSha256 !== undefined && marker.manifestSha256 !== expectedManifestSha256)
    throw new Error("Remote release manifest SHA-256 does not match the expected binding");
  const { bytes } = await requestResource(
    new URL(WEBSITE_RESOURCE_MANIFEST_FILE, parseReleaseBase(value)),
    request,
    origin,
    undefined,
    report,
  );
  if (sha256(bytes) !== marker.manifestSha256)
    throw new Error("Website resource manifest SHA-256 mismatch");
  const manifest = WebsiteResourceManifestSchema.parse(JSON.parse(bytes.toString("utf8")));
  return { marker, manifest, publishedAt };
}

async function verifyPublicMedia(
  base: URL,
  kind: keyof typeof sharedMedia,
  asset: WebsiteFileDigest,
  request: typeof fetch,
  origin: string,
  report?: ReportProgress,
) {
  const media = sharedMedia[kind];
  const url = new URL(`/${media.key(asset.sha256)}`, base);
  const { status, headers, bytes } = await requestResource(url, request, origin, undefined, report);
  const cache = headers
    .get("cache-control")
    ?.split(",")
    .map((value) => value.trim());
  if (
    status !== 200 ||
    headers.get("content-type") !== media.contentType ||
    !cache?.includes("immutable") ||
    !cache.includes("max-age=31536000") ||
    bytes.length !== asset.bytes ||
    sha256(bytes) !== asset.sha256
  )
    throw new Error(
      `Public ${kind === "images" ? "image" : "video"} verification failed: ${asset.sha256}`,
    );
  if (kind === "videos") {
    const end = Math.min(31, bytes.length - 1);
    const partial = await requestResource(
      url,
      request,
      origin,
      undefined,
      report,
      `bytes=0-${end}`,
    );
    if (
      headers.get("accept-ranges") !== "bytes" ||
      partial.status !== 206 ||
      partial.headers.get("content-type") !== media.contentType ||
      partial.headers.get("content-range") !== `bytes 0-${end}/${bytes.length}` ||
      !partial.bytes.equals(bytes.subarray(0, end + 1))
    )
      throw new Error(`MP4 Range 校验失败：${url.pathname}`);
  }
}

export async function verifyPublishedRelease(
  value: string,
  request: typeof fetch = fetch,
  origin = "https://loomix.fun",
  expectedManifestSha256?: string,
  report?: ReportProgress,
) {
  const base = parseReleaseBase(value);
  const fetchFile = async (name: string): Promise<Buffer> =>
    (await requestResource(new URL(name, base), request, origin, undefined, report)).bytes;
  const release = await verifyPublishedManifest(
    value,
    request,
    origin,
    expectedManifestSha256,
    report,
  );
  const { manifest } = release;
  const [{ resources }, inventoryBytes] = await Promise.all([
    readWebsiteDocuments(manifest, fetchFile),
    fetchFile(WEBSITE_IMAGE_INVENTORY_FILE),
  ]);
  const { verify, images } = createViewVerifier(resources, inventoryBytes);
  await transferFiles(
    "views",
    manifest.views.files,
    transferPolicy.publicViews,
    (file) => file.bytes,
    (file) => file.path,
    async (file) => verify(file, await fetchFile(file.path)),
    report,
  );
  const image = images.values().next().value;
  const video = resources.videoInventory[0];
  if (image || video) report?.({ phase: "sample" });
  if (image) await verifyPublicMedia(base, "images", image, request, origin, report);
  if (video) await verifyPublicMedia(base, "videos", video, request, origin, report);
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
  const [imageBytes, videoBytes] = await Promise.all([
    fetchFile(WEBSITE_IMAGE_INVENTORY_FILE),
    fetchFile(WEBSITE_VIDEO_INVENTORY_FILE),
  ]);
  const images = readImageInventory(manifest.views.imageInventory, imageBytes);
  const videos = readVideoInventory(manifest.views.videoInventory, videoBytes);
  const locales = websiteViewLocales;
  const references = await Promise.all(
    locales.map(async (locale) => {
      const prefix = `${locale}/omnidex/details/`;
      const listPath = viewFile(locale, "plants/items");
      const listFile = manifest.views.files.find(({ path }) => path === listPath);
      if (!listFile) throw new Error(`缺少网站资料文档：${listPath}`);
      const detailFile = manifest.views.files.find(({ path }) => path.startsWith(prefix));
      const searchPath = searchIndexFile(locale);
      const expected = manifest.languages[locale]?.searchIndex;
      const [list, detail, search] = await Promise.all([
        fetchFile(listPath).then((bytes) => verifyViewDocument(locale, listFile, bytes)),
        detailFile &&
          fetchFile(detailFile.path).then((bytes) => verifyViewDocument(locale, detailFile, bytes)),
        fetchFile(searchPath),
      ]);
      if (!expected || search.length !== expected.bytes || sha256(search) !== expected.sha256)
        throw new Error(`Document SHA-256 or size mismatch: ${searchPath}`);
      SearchIndexSchema.parse(JSON.parse(search.toString("utf8")));
      return detail?.images[0] ?? list.images[0];
    }),
  );
  for (const reference of references) {
    if (!reference) continue;
    const image = images.get(reference.sha256);
    if (!image || image.width !== reference.width || image.height !== reference.height)
      throw new Error(`网站图片库存元数据不符：${reference.sha256}`);
  }
  const reference = references.find((value) => value !== undefined);
  const image = reference ? images.get(reference.sha256) : images.values().next().value;
  const video = videos.values().next().value;
  if (image) await verifyPublicMedia(base, "images", image, request, origin);
  if (video) await verifyPublicMedia(base, "videos", video, request, origin);
  return release;
}

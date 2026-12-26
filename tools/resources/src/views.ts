import { isDeepStrictEqual } from "node:util";
import type { MultilingualResources } from "./load.ts";
import {
  decodeView,
  projectLifeGuide,
  findOmnidexShard,
  isViewPath,
  OMNIDEX_SHARD_BYTES,
  omnidexDetailId,
  omnidexShardStarts,
  parseOmnidexShard,
  viewFile,
  websiteViewLocales,
  type WebsiteViewLocale,
  WebsiteImageInventorySchema,
  WebsiteVideoInventorySchema,
  websiteViewPaths,
  type WebsiteResourceManifest,
  type WebsiteFileDigest,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { sha256 } from "./files.ts";

export function verifyViewInventory(resources: WebsiteResources) {
  const { manifest, dataset } = resources;
  const starts = omnidexShardStarts(manifest.views.files);
  const expected = new Set<string>();
  const shards = new Map<string, number[]>();
  for (const kind of websiteViewPaths(dataset)) {
    const id = omnidexDetailId(kind);
    for (const locale of websiteViewLocales) {
      if (id === null) {
        expected.add(viewFile(locale, kind));
        continue;
      }
      const start = findOmnidexShard(starts[locale], id);
      if (start === undefined) throw new Error(`缺少网站资料文档：${viewFile(locale, kind)}`);
      const path = viewFile(locale, `omnidex/details/${start}`);
      if (id === start) expected.add(path);
      const ids = shards.get(path) ?? [];
      ids.push(id);
      shards.set(path, ids);
    }
  }
  for (const { path } of manifest.views.files) {
    if (!expected.delete(path)) throw new Error(`多余或重复的网站资料文档：${path}`);
  }
  if (expected.size) throw new Error(`缺少网站资料文档：${[...expected].slice(0, 5).join(", ")}`);
  for (const ids of shards.values()) ids.sort((left, right) => left - right);
  return shards;
}

export function readImageInventory(descriptor: WebsiteFileDigest, bytes: Uint8Array) {
  if (bytes.length !== descriptor.bytes || sha256(bytes) !== descriptor.sha256)
    throw new Error("网站图片库存校验失败");
  const rows = WebsiteImageInventorySchema.parse(JSON.parse(Buffer.from(bytes).toString("utf8")));
  const images = new Map(rows.map((image) => [image.sha256, image]));
  if (images.size !== rows.length) throw new Error("网站图片库存存在重复记录");
  return images;
}

export function readVideoInventory(descriptor: WebsiteFileDigest, bytes: Uint8Array) {
  if (bytes.length !== descriptor.bytes || sha256(bytes) !== descriptor.sha256)
    throw new Error("网站视频库存校验失败");
  const rows = WebsiteVideoInventorySchema.parse(JSON.parse(Buffer.from(bytes).toString("utf8")));
  return new Map(rows.map((video) => [video.assetId, video]));
}

export function verifyViewDocument(
  locale: WebsiteViewLocale,
  file: WebsiteResourceManifest["views"]["files"][number],
  bytes: Buffer,
  expectedIds?: readonly number[],
) {
  if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256)
    throw new Error(`网站资料文档校验失败：${file.path}`);
  const viewPath = file.path.slice(locale.length + 1, -".json".length);
  if (!isViewPath(viewPath)) throw new Error(`未知的网站资料文档：${file.path}`);
  const input: unknown = JSON.parse(bytes.toString("utf8"));
  const start = omnidexDetailId(viewPath);
  if (start === null) return decodeView(input, locale, viewPath);
  const shard = parseOmnidexShard(input, locale, start);
  const { documents, images } = shard;
  if (documents.size > 1 && bytes.length > OMNIDEX_SHARD_BYTES)
    throw new Error(`万象收藏分片超过大小限制：${file.path}`);
  const ids = [...documents.keys()];
  if (
    expectedIds &&
    (ids.length !== expectedIds.length || ids.some((id, index) => id !== expectedIds[index]))
  )
    throw new Error(`万象收藏分片的条目范围不符：${file.path}`);
  const usedImages = new Set<number>();
  for (const id of ids) shard.decode(id, usedImages);
  if (usedImages.size !== images.length)
    throw new Error(`网站资料的图片表存在未引用记录：${file.path}`);
  return { images };
}

export function createViewVerifier(
  resources: WebsiteResources & Partial<Pick<MultilingualResources, "byLocale">>,
  inventory: Uint8Array,
) {
  const shards = verifyViewInventory(resources);
  const { manifest, imageIndex } = resources;
  const images = new Map(imageIndex.images.map((entry) => [entry.sha256, entry]));
  const declared = readImageInventory(manifest.views.imageInventory, inventory);
  if (images.size !== declared.size) throw new Error("网站图片库存与图片索引数量不符");
  for (const [hash, image] of declared) {
    const source = images.get(hash);
    if (
      !source ||
      source.width !== image.width ||
      source.height !== image.height ||
      source.bytes !== image.bytes
    )
      throw new Error(`网站图片库存元数据不符：${hash}`);
  }

  function verify(file: WebsiteResourceManifest["views"]["files"][number], bytes: Buffer) {
    const locale = file.path.split("/", 1)[0] as WebsiteViewLocale;
    const view = verifyViewDocument(locale, file, bytes, shards.get(file.path));
    if (file.path === viewFile(locale, "life-guide/index")) {
      const source = resources.byLocale?.get(locale) ?? resources;
      const expected = projectLifeGuide(
        source.dataset.lifeGuide,
        imageIndex,
        source.videoInventory,
      );
      if (!("data" in view) || !isDeepStrictEqual(view.data, expected))
        throw new Error(`生活指南页面与资料集不一致 ${locale}`);
    }
    for (const image of view.images) {
      const actual = declared.get(image.sha256);
      if (!actual || actual.width !== image.width || actual.height !== image.height)
        throw new Error(`网站资料文档的图片元数据不符：${file.path}`);
    }
  }
  return { verify, images: declared };
}

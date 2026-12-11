import {
  decodeView,
  isViewPath,
  viewFile,
  translatedWebsiteLocales,
  type WebsiteViewLocale,
  WebsiteImageInventorySchema,
  websiteViewPaths,
  type WebsiteResourceManifest,
  type WebsiteFileDigest,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { sha256 } from "./files.ts";

export function verifyViewInventory(resources: WebsiteResources): void {
  const { manifest, dataset } = resources;
  const expected = new Set(
    websiteViewPaths(dataset).flatMap((kind) =>
      (manifest.translations
        ? [manifest.locale, ...translatedWebsiteLocales]
        : [manifest.locale]
      ).map((locale) => viewFile(locale, kind)),
    ),
  );
  for (const { path } of manifest.views.files) {
    if (!expected.delete(path)) throw new Error(`多余或重复的网站资料文档：${path}`);
  }
  if (expected.size) throw new Error(`缺少网站资料文档：${[...expected].slice(0, 5).join(", ")}`);
}

export function readImageInventory(descriptor: WebsiteFileDigest, bytes: Uint8Array) {
  if (bytes.length !== descriptor.bytes || sha256(bytes) !== descriptor.sha256)
    throw new Error("网站图片库存校验失败");
  const rows = WebsiteImageInventorySchema.parse(JSON.parse(Buffer.from(bytes).toString("utf8")));
  const images = new Map(rows.map((image) => [image.sha256, image]));
  if (images.size !== rows.length) throw new Error("网站图片库存存在重复记录");
  return images;
}

export function verifyViewDocument(
  locale: WebsiteViewLocale,
  file: WebsiteResourceManifest["views"]["files"][number],
  bytes: Buffer,
) {
  if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256)
    throw new Error(`网站资料文档校验失败：${file.path}`);
  const viewPath = file.path.slice(locale.length + 1, -".json".length);
  if (!isViewPath(viewPath)) throw new Error(`未知的网站资料文档：${file.path}`);
  return decodeView(JSON.parse(bytes.toString("utf8")), locale, viewPath);
}

export function createViewVerifier(resources: WebsiteResources, inventory: Uint8Array) {
  verifyViewInventory(resources);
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
    const view = verifyViewDocument(locale, file, bytes);
    for (const image of view.images) {
      const actual = declared.get(image.sha256);
      if (!actual || actual.width !== image.width || actual.height !== image.height)
        throw new Error(`网站资料文档的图片元数据不符：${file.path}`);
    }
  }
  return { verify, images: declared };
}

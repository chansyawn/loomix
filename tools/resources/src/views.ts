import {
  decodeView,
  isViewPath,
  viewFile,
  WebsiteImageInventorySchema,
  websiteViewPaths,
  type WebsiteResourceManifest,
  type WebsiteResources,
} from "@loomix/schema/website-resources";
import { sha256 } from "./release.ts";

export function verifyViewInventory(resources: WebsiteResources): void {
  const { manifest, dataset } = resources;
  if (!manifest.views) return;
  const expected = new Set(
    websiteViewPaths(dataset).map((kind) => viewFile(manifest.locale, kind)),
  );
  for (const { path } of manifest.views.files) {
    if (!expected.delete(path)) throw new Error(`多余或重复的网站资料文档：${path}`);
  }
  if (expected.size) throw new Error(`缺少网站资料文档：${[...expected].slice(0, 5).join(", ")}`);
}

export function readViewImageInventory(
  manifest: Pick<WebsiteResourceManifest, "views">,
  bytes: Uint8Array,
) {
  const descriptor = manifest.views?.imageInventory;
  if (!descriptor || bytes.length !== descriptor.bytes || sha256(bytes) !== descriptor.sha256)
    throw new Error("网站图片库存校验失败");
  const rows = WebsiteImageInventorySchema.parse(JSON.parse(Buffer.from(bytes).toString("utf8")));
  const images = new Map(rows.map((image) => [image.sha256, image]));
  if (images.size !== rows.length) throw new Error("网站图片库存存在重复记录");
  return images;
}

export function createViewVerifier(resources: WebsiteResources, inventory: Uint8Array) {
  verifyViewInventory(resources);
  const { manifest, imageIndex } = resources;
  const images = new Map(imageIndex.images.map((entry) => [entry.sha256, entry]));
  const declared = readViewImageInventory(manifest, inventory);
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
  return createPublishedViewVerifier(manifest, declared);
}

export function createPublishedViewVerifier(
  { locale }: Pick<WebsiteResourceManifest, "locale">,
  declared: ReturnType<typeof readViewImageInventory>,
) {
  const unused = new Set(declared.keys());
  function verify(
    file: NonNullable<WebsiteResourceManifest["views"]>["files"][number],
    bytes: Buffer,
  ) {
    if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256)
      throw new Error(`网站资料文档校验失败：${file.path}`);
    const kind = file.path.slice(locale.length + 1, -".json".length);
    if (!isViewPath(kind)) throw new Error(`未知的网站资料文档：${file.path}`);
    const view = decodeView(JSON.parse(bytes.toString("utf8")), locale, kind);
    for (const image of view.images) {
      const actual = declared.get(image.sha256);
      if (!actual || actual.width !== image.width || actual.height !== image.height)
        throw new Error(`网站资料文档的图片元数据不符：${file.path}`);
      unused.delete(image.sha256);
    }
  }
  function finish() {
    if (unused.size) throw new Error(`网站图片库存含有 ${unused.size} 张未引用图片`);
  }
  return { verify, finish };
}

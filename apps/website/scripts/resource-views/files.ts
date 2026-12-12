import type { ImageIndex } from "@loomix/schema/assets";
import type { Dataset } from "@loomix/schema/dataset";
import {
  createViewEncoder,
  createImageTable,
  WEBSITE_RESOURCE_FORMAT_VERSION,
  OMNIDEX_SHARD_BYTES,
  omnidexDetailId,
  viewFile,
  websiteViewPaths,
  type ViewPath,
  type WebsiteViewLocale,
} from "@loomix/schema/website-resources";

export function* encodeViewFiles(
  dataset: Dataset,
  imageIndex: ImageIndex,
  locale: WebsiteViewLocale,
  views: Iterable<[ViewPath, unknown]>,
): Generator<[string, string]> {
  const encode = createViewEncoder(imageIndex, locale);
  const expected = new Set(websiteViewPaths(dataset));
  const entries: { viewPath: ViewPath; data: unknown }[] = [];
  let table = createImageTable();
  let entryBytes = 0;
  let first = 0;
  let previous = 0;
  function shard() {
    return {
      formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
      locale,
      images: table.images,
      entries,
    };
  }
  function flush(): [string, string] {
    return [viewFile(locale, `omnidex/details/${first}`), JSON.stringify(shard())];
  }
  for (const [kind, value] of views) {
    if (!expected.delete(kind)) throw new Error(`重复或无效的网站资料：${kind}`);
    const id = omnidexDetailId(kind);
    if (id === null) {
      yield [viewFile(locale, kind), JSON.stringify(encode(kind, value))];
      continue;
    }
    if (id <= previous) throw new Error(`万象收藏详情 ID 未按升序生成：${kind}`);
    previous = id;
    const imageCount = table.images.length;
    const encodeEntry = () => ({ viewPath: kind, data: encode(kind, value, table).data });
    let entry = encodeEntry();
    let bytes = Buffer.byteLength(JSON.stringify(entry));
    const envelopeBytes = Buffer.byteLength(JSON.stringify({ ...shard(), entries: [] }));
    if (entries.length && envelopeBytes + entryBytes + 1 + bytes > OMNIDEX_SHARD_BYTES) {
      table.images.length = imageCount;
      yield flush();
      table = createImageTable();
      entries.length = 0;
      entryBytes = 0;
      entry = encodeEntry();
      bytes = Buffer.byteLength(JSON.stringify(entry));
    }
    if (!entries.length) first = id;
    entryBytes += bytes + (entries.length ? 1 : 0);
    entries.push(entry);
  }
  if (expected.size) throw new Error(`未生成网站资料：${[...expected].slice(0, 5).join(", ")}`);
  if (entries.length) yield flush();
}

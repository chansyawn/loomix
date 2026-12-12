import type { ImageIndex } from "@loomix/schema/assets";
import type { Dataset } from "@loomix/schema/dataset";
import {
  createViewEncoder,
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
  const pending: string[] = [];
  let size = 2;
  let first = 0;
  let previous = 0;
  function shard(): [string, string] {
    return [viewFile(locale, `omnidex/details/${first}`), `[${pending.join(",")}]`];
  }
  for (const [kind, value] of views) {
    if (!expected.delete(kind)) throw new Error(`重复或无效的网站资料：${kind}`);
    const text = JSON.stringify(encode(kind, value));
    const id = omnidexDetailId(kind);
    if (id === null) {
      yield [viewFile(locale, kind), text];
      continue;
    }
    if (id <= previous) throw new Error(`万象收藏详情 ID 未按升序生成：${kind}`);
    previous = id;
    const bytes = Buffer.byteLength(text);
    if (pending.length && size + 1 + bytes > OMNIDEX_SHARD_BYTES) {
      yield shard();
      pending.length = 0;
      size = 2;
    }
    if (!pending.length) first = id;
    size += bytes + (pending.length ? 1 : 0);
    pending.push(text);
  }
  if (expected.size) throw new Error(`未生成网站资料：${[...expected].slice(0, 5).join(", ")}`);
  if (pending.length) yield shard();
}

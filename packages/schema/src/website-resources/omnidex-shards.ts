import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import {
  detailId,
  viewDocument,
  decodeViewData,
  WebsiteViewLocaleSchema,
  websiteViewLocales,
  type WebsiteViewLocale,
} from "./views.ts";

export const OMNIDEX_SHARD_BYTES = 192 * 1024;
const prefix = "omnidex/details/";

export function omnidexDetailId(path: string) {
  return path.startsWith(prefix) ? detailId(path.slice(prefix.length)) : null;
}

export const OmnidexShardStartsSchema = z.record(
  WebsiteViewLocaleSchema,
  IdSchema.array().refine(
    (ids) => ids.every((id, index) => index === 0 || id > ids[index - 1]!),
    "万象收藏分片起始 ID 必须严格递增",
  ),
);

export function omnidexShardStarts(files: readonly { path: string }[]) {
  const starts = websiteViewLocales.map((locale) => {
    const directory = `${locale}/${prefix}`;
    const ids: number[] = [];
    for (const { path } of files) {
      if (!path.startsWith(directory)) continue;
      const id = detailId(path.slice(directory.length, -".json".length));
      if (id === null || !path.endsWith(".json"))
        throw new Error(`无效的万象收藏分片路径：${path}`);
      ids.push(id);
    }
    return [locale, ids.sort((left, right) => left - right)];
  });
  return OmnidexShardStartsSchema.parse(Object.fromEntries(starts));
}

export function findOmnidexShard(starts: readonly number[], id: number): number | undefined {
  let low = 0;
  let high = starts.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (starts[middle]! <= id) low = middle + 1;
    else high = middle;
  }
  return starts[low - 1];
}

const shardSchema = viewDocument.omit({ viewPath: true, data: true }).extend({
  entries: viewDocument.pick({ viewPath: true, data: true }).array().min(1),
});

export function parseOmnidexShard(input: unknown, locale: WebsiteViewLocale, start: number) {
  const shard = shardSchema.parse(input);
  if (shard.locale !== locale) throw new Error(`网站资料的路径或语言不符：${locale}/${start}`);
  const { images } = shard;
  if (new Set(images.map(({ sha256 }) => sha256)).size !== images.length)
    throw new Error(`网站资料的图片表存在重复记录：${locale}/${start}`);
  const documents = new Map<number, unknown>();
  let previous = 0;
  for (const { viewPath, data } of shard.entries) {
    const id = omnidexDetailId(viewPath);
    if (id === null) throw new Error(`网站资料的路径或语言不符：${locale}/${viewPath}`);
    if ((!previous && id !== start) || id <= previous)
      throw new Error(`万象收藏分片起始 ID 或顺序不符：${locale}/${start}`);
    documents.set(id, data);
    previous = id;
  }
  return {
    documents,
    images,
    decode(id: number, usedImages?: Set<number>) {
      return decodeViewData(documents.get(id), `omnidex/details/${id}`, images, usedImages);
    },
  };
}

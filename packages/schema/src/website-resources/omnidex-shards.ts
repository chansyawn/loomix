import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import {
  detailId,
  WebsiteResourceFormatVersionSchema,
  WebsiteViewLocaleSchema,
  websiteViewLocales,
  type WebsiteViewLocale,
} from "./views.ts";

export const OMNIDEX_SHARD_BYTES = 128 * 1024;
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

const header = z.object({
  formatVersion: WebsiteResourceFormatVersionSchema,
  locale: WebsiteViewLocaleSchema,
  viewPath: z.string(),
});

export function parseOmnidexShard(input: unknown, locale: WebsiteViewLocale, start: number) {
  if (!Array.isArray(input) || !input.length)
    throw new Error(`无效的万象收藏分片：${locale}/${start}`);
  const documents = new Map<number, unknown>();
  let previous = 0;
  for (const document of input) {
    const metadata = header.parse(document);
    const id = omnidexDetailId(metadata.viewPath);
    if (metadata.locale !== locale || id === null)
      throw new Error(`网站资料的路径或语言不符：${locale}/${metadata.viewPath}`);
    if ((!previous && id !== start) || id <= previous)
      throw new Error(`万象收藏分片起始 ID 或顺序不符：${locale}/${start}`);
    documents.set(id, document);
    previous = id;
  }
  return documents;
}

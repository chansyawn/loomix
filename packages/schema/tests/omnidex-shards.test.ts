import { expect, test } from "vite-plus/test";
import {
  findOmnidexShard,
  omnidexShardStarts,
  OmnidexShardStartsSchema,
  parseOmnidexShard,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "../src/website-resources/index.ts";

test("从各语言文件名分别提取起始 ID，按数值排序并忽略独立详情", () => {
  const starts = omnidexShardStarts([
    { path: "en/omnidex/details/100.json" },
    { path: "en/omnidex/details/2.json" },
    { path: "ja/omnidex/details/30.json" },
    { path: "zh-CN/neighbors/details/1.json" },
  ]);
  expect(starts).toEqual({ ...omnidexShardStarts([]), en: [2, 100], ja: [30] });
  expect(findOmnidexShard(starts["zh-CN"], 2)).toBeUndefined();
  expect(findOmnidexShard(starts.en, 1)).toBeUndefined();
  expect(findOmnidexShard(starts.en, 2)).toBe(2);
  expect(findOmnidexShard(starts.en, 99)).toBe(2);
  expect(findOmnidexShard(starts.en, 100)).toBe(100);
  expect(findOmnidexShard(starts.en, Number.MAX_SAFE_INTEGER)).toBe(100);
});

test("分片索引要求各语言齐全，起始 ID 为严格递增的正整数", () => {
  const starts = omnidexShardStarts([]);
  for (const en of [undefined, [0], [2, 2], [10, 2], [1.5]]) {
    expect(OmnidexShardStartsSchema.safeParse({ ...starts, en }).success).toBe(false);
  }
  expect(() => omnidexShardStarts([{ path: "en/omnidex/details/01.json" }])).toThrow(
    "无效的万象收藏分片路径",
  );
});

test("分片只能包含同一语言、从指定 ID 升序排列的万象收藏详情", () => {
  const header = {
    formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
    locale: "ja",
    images: [],
  };
  const first = { viewPath: "omnidex/details/2", data: {} };
  const next = { ...first, viewPath: "omnidex/details/10" };
  const parse = (entries: unknown) => parseOmnidexShard({ ...header, entries }, "ja", 2);
  expect([...parse([first, next]).documents.keys()]).toEqual([2, 10]);
  for (const input of [
    first,
    [],
    [next],
    [first, first],
    [first, next, first],
    [first, { ...next, locale: "en" }],
    [first, { ...next, viewPath: "neighbors/details/10" }],
  ]) {
    expect(() => parse(input)).toThrow();
  }
});

import {
  OMNIDEX_SHARD_BYTES,
  omnidexDetailId,
  websiteViewPaths,
  type ViewPath,
  type WebsiteViewLocale,
} from "@loomix/schema/website-resources";
import { expect, test } from "vite-plus/test";
import { material } from "../../../packages/schema/tests/fixture.ts";
import { emptyWebsiteResources } from "../../../tools/resources/tests/fixture.ts";
import { encodeViewFiles } from "./resource-views/files.ts";

function fixture(ids: number[]) {
  const { dataset, imageIndex } = emptyWebsiteResources();
  dataset.catalog.items.push(...ids.map(material));
  const views = websiteViewPaths(dataset).map<[ViewPath, unknown]>((path) => [path, {}]);
  return { dataset, imageIndex, views };
}

function encode(locale: WebsiteViewLocale, names: string[]) {
  const { dataset, imageIndex, views } = fixture(names.map((_, index) => index + 1));
  for (const view of views) {
    const id = omnidexDetailId(view[0]);
    if (id !== null) view[1] = { id, name: names[id - 1] };
  }
  return new Map(encodeViewFiles(dataset, imageIndex, locale, views));
}

test("按 UTF-8 字节计算数组括号和逗号，恰好 128 KiB 时同片，多一字节时另起一片", () => {
  const first = "zh-CN/omnidex/details/1.json";
  const second = "zh-CN/omnidex/details/2.json";
  const base = encode("zh-CN", ["材料", "花"]).get(first)!;
  const padding = "a".repeat(128 * 1024 - Buffer.byteLength(base));
  const exact = encode("zh-CN", ["材料", "花" + padding]);
  expect(Buffer.byteLength(exact.get(first)!)).toBe(128 * 1024);
  expect(exact.has(second)).toBe(false);
  const split = encode("zh-CN", ["材料", "花" + padding + "a"]);
  expect(JSON.parse(split.get(first)!)).toHaveLength(1);
  expect(JSON.parse(split.get(second)!)).toMatchObject([{ viewPath: "omnidex/details/2" }]);
  expect(JSON.parse(split.get("zh-CN/omnidex/index.json")!)).toMatchObject({
    viewPath: "omnidex/index",
  });
});

test("各语言按本语正文独立分片，超大条目独占文件", () => {
  const short = encode("en", ["one", "two", "three"]);
  const long = encode("ja", ["一", "二".repeat(OMNIDEX_SHARD_BYTES / 2), "三"]);
  expect(JSON.parse(short.get("en/omnidex/details/1.json")!)).toHaveLength(3);
  for (const id of [1, 2, 3]) {
    const text = long.get(`ja/omnidex/details/${id}.json`)!;
    expect(JSON.parse(text)).toMatchObject([{ data: { id } }]);
    expect(Buffer.byteLength(text) > OMNIDEX_SHARD_BYTES).toBe(id === 2);
  }
});

test("拒绝乱序、重复或遗漏的万象收藏详情", () => {
  const { dataset, imageIndex, views } = fixture([1, 10]);
  const first = views.find(([path]) => path === "omnidex/details/1")!;
  const second = views.find(([path]) => path === "omnidex/details/10")!;
  const write = (entries: typeof views) => [...encodeViewFiles(dataset, imageIndex, "en", entries)];
  expect(() => write([second, first])).toThrow("未按升序");
  expect(() => write([...views, first])).toThrow("重复");
  expect(() => write(views.filter((view) => view !== second))).toThrow("未生成网站资料");
});

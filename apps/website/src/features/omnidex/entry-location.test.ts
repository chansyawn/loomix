import { expect, test } from "vite-plus/test";
import {
  omnidexEntryLocation,
  omnidexListPath,
  omnidexReturnLocation,
  priceEntryLocation,
} from "./entry-location";

test.each([
  { id: 1, kind: "plant" },
  { id: 20, kind: "seed" },
  { id: 100, kind: "plants.series" },
  { id: 200, kind: "furniture" },
  { id: 300, kind: "dish" },
])("$kind 使用自身编号，清空旧查询参数", (record) => {
  expect(omnidexEntryLocation(record)).toEqual({
    to: "/omnidex/$id",
    params: { id: String(record.id) },
    search: {},
  });
});

test("商店保留详情锚点、来源商店及查询参数", () => {
  expect(priceEntryLocation(1, true)).toMatchObject({ hash: "purchase-offers" });
  expect(priceEntryLocation(1, false)).toMatchObject({ hash: "recycle-prices" });
  expect(omnidexListPath("/shops/neighbor-wardrobe")).toBe("/shops");
  expect(omnidexListPath("/shops/invalid")).toBeUndefined();
  expect(
    omnidexReturnLocation({
      href: "/shops/glenns-goods?category=furniture&quote=purchase&sort=purchase%3A200002&direction=desc#results",
      index: 0,
    }),
  ).toEqual({
    to: "/shops/$shopSlug",
    params: { shopSlug: "glenns-goods" },
    search: {
      category: "furniture",
      quote: "purchase",
      sort: "purchase:200002",
      direction: "desc",
    },
    hash: "results",
  });
});

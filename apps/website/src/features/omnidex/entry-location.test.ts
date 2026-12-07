import { expect, test } from "vite-plus/test";
import { catalogEntryLocation, omnidexReturnLocation, priceEntryLocation } from "./entry-location";

test.each([
  { id: 1, kind: "plant" },
  { id: 20, kind: "seed" },
  { id: 100, kind: "plants.series" },
  { id: 200, kind: "furniture" },
  { id: 300, kind: "dish" },
])("$kind 使用自身编号，清空旧查询参数", (record) => {
  expect(catalogEntryLocation(record)).toEqual({
    to: "/catalog/$id",
    params: { id: String(record.id) },
    search: {},
  });
});

test("价格查询使用对应详情锚点，返回时保留购买查询和排序", () => {
  expect(priceEntryLocation(1, "buy")).toMatchObject({ hash: "purchase-offers" });
  expect(priceEntryLocation(1, "recycle")).toMatchObject({ hash: "recycle-prices" });
  expect(
    omnidexReturnLocation({
      href: "/prices?view=buy&item=1&sort=purchase%3A200002&direction=desc",
      index: 0,
    }),
  ).toEqual({
    to: "/prices",
    search: { view: "buy", item: 1, sort: "purchase:200002", direction: "desc" },
    hash: "",
  });
});

import { expect, test } from "vite-plus/test";
import { marketInterval } from "@loomix/schema/market";
import { marketCatalog } from "./catalog.ts";
import { offerPage } from "./offers.ts";
import {
  collect,
  currentSnapshot,
  mergeItemOffers,
  regions,
  upstreamList,
  type SourceList,
} from "./snapshot.ts";

const now = Date.UTC(2026, 11, 30);
const catalog = marketCatalog({
  crops: [1, 2],
  goods: [
    [101, 9, "clothing"],
    [102, 9, "clothing"],
    [103, 10, "furniture"],
  ],
});
function row(
  id: number,
  price: number,
  uid: string,
  code = "",
  publish = uid,
): SourceList["entries"][number] {
  return {
    batch_id: 42,
    stale_period: false,
    publish_id: publish,
    visit_code: code,
    publisher: { region_name: regions.asia, uid, nickname: "Example " + uid },
    item: { item_id: id, category_l1: id <= 2 ? 0 : 5, category_l2: 0, price },
  };
}
function list(...entries: SourceList["entries"]): SourceList {
  return { cur_batch_id: 42, cur_refresh_end_time: String((now + 3600000) / 1000), entries };
}
const selection = { server: "asia", version: "version", onlyWithCode: false, page: 1 } as const;

test("同一发布可含多件物品，同物品多商品只计一位发布者", () => {
  const one = row(101, 200, "A");
  const two = row(102, 100, "A", "code");
  const sample = collect(
    "asia",
    "clothing",
    [list(one, two), list(one, row(102, 50, "B"))],
    catalog,
    now,
  );
  expect(sample.snapshot.board.sample).toEqual({ received: 4, included: 3, expired: 0 });
  expect(sample.snapshot.board.items).toEqual([
    {
      itemId: 9,
      publisherCount: 2,
      withCodeCount: 1,
      minPrice: 50,
      maxPrice: 200,
      sources: [
        { goodsId: 101, categoryL2Id: null },
        { goodsId: 102, categoryL2Id: null },
      ],
    },
  ]);
  const page = offerPage(
    { ...selection, kind: "offers", category: "clothing", itemId: 9 },
    sample.candidates,
    "start",
    "end",
  );
  expect(page.offers.map((x) => [x.uid, x.price, x.goodsId])).toEqual([
    ["A", 100, 102],
    ["B", 50, 102],
  ]);
  expect(JSON.stringify(sample.snapshot)).not.toContain("Example");
  expect(catalog.byItem.get(9)?.goodsIds).toEqual([101, 102]);
  expect(() =>
    marketCatalog({
      crops: [],
      goods: [
        [1, 2, "clothing"],
        [1, 3, "furniture"],
      ],
    }),
  ).toThrow();
});
test("去掉旧记录及重复项后区分空样本、无映射和部分缺失", () => {
  const old = row(1, 10, "A");
  const sample = collect(
    "asia",
    "crops",
    [list({ ...old, stale_period: true }, { ...old, batch_id: 41 })],
    catalog,
    now,
  );
  expect(sample.snapshot.board).toMatchObject({
    status: "fresh",
    items: [],
    sample: { received: 2, expired: 2, included: 0 },
  });
  const missing = row(109, 20, "M");
  expect(() => collect("asia", "clothing", [list(missing)], catalog, now)).toThrow();
  expect(
    collect("asia", "clothing", [list(missing, row(102, 30, "X"), row(102, 40, "Y"))], catalog, now)
      .unmapped,
  ).toBe(1);
});

test("明确失效只撤销本批同一发布的对应商品，不伤及另一商品和重新发布的报价", () => {
  const first = row(101, 200, "A", "old");
  const second = row(102, 100, "A", "code");
  const sample = (time: number, ...rows: SourceList["entries"]) =>
    collect("asia", "clothing", [list(...rows)], catalog, time);
  const original = sample(now, first, second);
  const invalid = sample(
    now + 30_000,
    { ...first, stale_period: true },
    { ...second, stale_period: true, batch_id: 41 },
  );
  expect(invalid.invalidated).toHaveLength(1);
  const kept = mergeItemOffers(original.candidates, invalid);
  expect(kept).toMatchObject([{ goodsId: 102, visitCode: "code" }]);
  const update = sample(now + 60_000, row(101, 80, "A", "", "again"));
  const fresh = mergeItemOffers(kept, update);
  expect(fresh).toMatchObject([{ goodsId: 101, visitCode: null, price: 80 }]);
  expect(mergeItemOffers(fresh, invalid)).toEqual(fresh);
  for (const entries of [
    [first, { ...first, stale_period: true }],
    [{ ...first, stale_period: true }, first],
  ]) {
    const conflict = sample(now + 90_000, ...entries);
    expect(conflict.candidates).toEqual([]);
    expect(conflict.invalidated).toHaveLength(1);
  }
});
test("混服、串品类、跨批、无效时间和缺失身份拒绝发布", () => {
  const entry = row(1, 30, "A");
  const sample = list(entry);
  const parse = (input: SourceList) => collect("asia", "crops", [sample, input], catalog, now);
  expect(() =>
    parse(list({ ...entry, publisher: { ...entry.publisher, region_name: regions.europe } })),
  ).toThrow();
  expect(() => parse(list(row(101, 50, "A")))).toThrow();
  expect(() => parse({ ...sample, cur_batch_id: 43 })).toThrow();
  expect(() => parse({ ...sample, cur_refresh_end_time: String(now / 1000) })).toThrow();
  expect(
    upstreamList.safeParse(list({ ...entry, publisher: { ...entry.publisher, nickname: " " } }))
      .success,
  ).toBe(false);
});
test("先筛选再按发布者选优，菜市第二位留给最高有码报价，跨页不重复", () => {
  const rows = list(
    row(1, 40, "A"),
    row(1, 39, "B"),
    row(1, 38, "C"),
    row(1, 37, "D", "D"),
    row(1, 36, "A", "A", "another"),
    row(2, 95, "A"),
  );
  const { candidates, snapshot } = collect("asia", "crops", [rows], catalog, now);
  expect(snapshot.board.items[0]).toMatchObject({
    publisherCount: 4,
    withCodeCount: 2,
    maxPrice: 40,
    maxPriceWithCode: 37,
  });
  const request = { ...selection, kind: "offers", category: "crops", itemId: 1 } as const;
  const page = offerPage(request, candidates, "start", "end");
  expect(page.offers.map((x) => x.uid)).toEqual(["A", "D", "B"]);
  expect(page.offers[0]).toMatchObject({ price: 40, visitCode: null });
  expect(page.hasMore).toBe(true);
  const full = offerPage({ ...request, all: true }, candidates, "start", "end");
  expect(full).toMatchObject({ hasMore: false, matchedPublisherCount: 4 });
  expect(full.offers.map((x) => x.price)).toEqual([40, 39, 38, 37]);
  expect(
    offerPage({ ...request, page: 2 }, candidates, "start", "end").offers.map((x) => x.uid),
  ).toEqual(["C"]);
  const coded = offerPage({ ...request, onlyWithCode: true }, candidates, "start", "end");
  expect(coded.offers.map((x) => [x.uid, x.price, x.visitCode])).toEqual([
    ["D", 37, "D"],
    ["A", 36, "A"],
  ]);
  expect(
    offerPage({ ...request, all: true, onlyWithCode: true }, candidates, "start", "end"),
  ).toEqual(coded);
  const table = offerPage(
    { ...selection, kind: "quotes", asc: true, category: "crops" },
    candidates,
    "start",
    "end",
  );
  expect(table.offers.map((x) => x.price)).toEqual([37, 38, 39, 40, 95]);
});
test("同价且星空码条件相同时，按最近采集时间排序后再分页", () => {
  const offers = (id: 1 | 101) => {
    const category = id === 1 ? "crops" : "clothing";
    const group = (time: number, ...uids: string[]) =>
      collect(
        "asia",
        category,
        [list(...uids.map((uid) => row(id, 12, uid, "code")))],
        catalog,
        time,
      ).candidates;
    return [...group(now, "A", "B"), ...group(now + 1000, "D", "C")];
  };
  for (const category of ["crops", "clothing"] as const) {
    const crop = category === "crops";
    const rows = offers(crop ? 1 : 101);
    const q = { ...selection, kind: "offers", category, itemId: crop ? 1 : 9 } as const;
    expect(offerPage(q, rows, "start", "end").offers.map((o) => o.uid)).toEqual(["C", "D", "A"]);
    expect(offerPage({ ...q, page: 2 }, rows, "start", "end").offers.map((o) => o.uid)).toEqual([
      "B",
    ]);
  }
  const quotes = { ...selection, kind: "quotes", asc: true, category: "crops" } as const;
  expect(offerPage(quotes, offers(1), "start", "end").offers.map((o) => o.uid)).toEqual([
    "C",
    "D",
    "A",
    "B",
  ]);
});

test("常规采集延迟不截断报价和联系方式，官方批次到期后全部失效", () => {
  const rows = list(row(1, 12, "A", "demo"));
  const { snapshot } = collect("asia", "crops", [rows], catalog, now);
  const delayed = currentSnapshot(snapshot, now + marketInterval, true);
  expect(delayed.board).toMatchObject({
    status: "delayed",
    contactUntil: snapshot.board.refreshEndAt,
    items: [{ withCodeCount: 1, maxPriceWithCode: 12, maxPrice: 12 }],
  });
  expect(currentSnapshot(snapshot, now + 3 * marketInterval, true).board).toEqual(delayed.board);
  expect(
    currentSnapshot(snapshot, Date.parse(snapshot.board.refreshEndAt!), true).board,
  ).toMatchObject({
    status: "unavailable",
    items: [],
  });
  const summary = currentSnapshot(snapshot, now, false);
  expect(summary.board).toMatchObject({
    contactUntil: null,
    items: [{ withCodeCount: null, maxPriceWithCode: null }],
  });
  const short = collect(
    "asia",
    "crops",
    [{ ...rows, cur_refresh_end_time: String(now / 1000 + 20) }],
    catalog,
    now,
  );
  expect(short.snapshot.board.contactUntil).toBe(short.snapshot.board.validUntil);
  expect(currentSnapshot(short.snapshot, now + 20_000, true).board.status).toBe("unavailable");
});

import { expect, test } from "vite-plus/test";
import { marketInterval } from "@loomix/schema/market";
import { marketCatalog } from "@loomix/schema/market/catalog";
import { itemOffers } from "./offers.ts";
import {
  aggregate,
  collect,
  currentBoard,
  mergeItemOffers,
  regions,
  upstreamList,
  type SourceList,
} from "./snapshot.ts";

const now = Date.UTC(2026, 11, 30);
const catalog = marketCatalog({
  crops: [1, 2],
  goods: [
    [101, 9, "clothing", false],
    [102, 9, "clothing", true],
    [103, 10, "furniture", true],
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
    item: { item_id: id, category_l1: id <= 2 ? 0 : 5, price },
  };
}
function list(...entries: SourceList["entries"]): SourceList {
  return { cur_batch_id: 42, cur_refresh_end_time: String((now + 3600000) / 1000), entries };
}
const selection = { server: "asia", version: "version", onlyWithCode: false } as const;

test("商品索引拒绝缺失、重复或跨分类的三级商品映射", () => {
  expect(() => marketCatalog({ crops: [], goods: [[1, 9, "clothing", false]] })).toThrow("缺少");
  expect(() =>
    marketCatalog({
      crops: [],
      goods: [
        [1, 9, "clothing", true],
        [2, 9, "clothing", true],
      ],
    }),
  ).toThrow("多个");
  expect(() =>
    marketCatalog({
      crops: [],
      goods: [
        [1, 9, "clothing", true],
        [2, 9, "furniture", false],
      ],
    }),
  ).toThrow("缺少");
});

test("带码有效期按玩家去重，取最近半小时和星空码期限的交集", () => {
  const stamp = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
  const { candidates } = collect(
    "asia",
    "clothing",
    [
      list(
        ...["A", "B", "C", "D", "E", "F"].map((uid) => row(102, 50, uid, "code")),
        row(101, 50, "A", "code"),
      ),
    ],
    catalog,
    now,
  );
  const until = () => aggregate("clothing", candidates)[0].enoughCodesUntil;
  expect(until()).toBe(stamp(30));
  candidates[0].visitCodeExpiresAt = stamp(1);
  candidates[1].lastSeenAt = stamp(-29);
  expect(until()).toBe(stamp(30));
  candidates[2].visitCodeExpiresAt = stamp(4);
  expect(until()).toBe(stamp(4));
  candidates[2].visitCode = null;
  expect(until()).toBe(stamp(1));
  candidates[1].visitCode = null;
  expect(until()).toBeUndefined();
});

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
  expect(sample.sample).toEqual({ received: 4, included: 3, expired: 0 });
  expect(sample.snapshot.board.items).toEqual([
    {
      itemId: 9,
      publisherCount: 2,
      withCodeCount: 1,
    },
  ]);
  const offers = itemOffers(
    { ...selection, kind: "offers", category: "clothing", itemId: 9 },
    sample.candidates,
    now,
  );
  expect(offers.map((x) => [x.uid, x.price])).toEqual([
    ["A", 100],
    ["B", 50],
  ]);
  expect(offers[0]).not.toHaveProperty("goodsId");
  expect(JSON.stringify(sample.snapshot)).not.toContain("Example");
  expect(catalog.byItem.get(9)?.levelThreeId).toBe(102);
  expect(() =>
    marketCatalog({
      crops: [],
      goods: [
        [1, 2, "clothing", true],
        [1, 3, "furniture", true],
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
  });
  expect(sample.sample).toEqual({ received: 2, expired: 2, included: 0 });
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
test("同一发布只采到部分商品时保留其他价格和原采集时间，不复活旧码或已撤回商品", () => {
  const first = row(101, 200, "A", "old");
  const second = row(102, 100, "A", "old");
  const sample = (time: number, ...rows: SourceList["entries"]) =>
    collect("asia", "clothing", [list(...rows)], catalog, time);
  const original = sample(now, first, second);
  const partial = sample(now + 30_000, row(101, 180, "A"));
  const rows = mergeItemOffers(original.candidates, partial);
  expect(rows).toMatchObject([
    { goodsId: 102, price: 100, visitCode: null, lastSeenAt: new Date(now).toISOString() },
    { goodsId: 101, price: 180, visitCode: null },
  ]);
  const query = { ...selection, kind: "offers", category: "clothing", itemId: 9 } as const;
  expect(itemOffers(query, rows, now + 30_000)).toMatchObject([{ price: 100 }]);
  expect(itemOffers({ ...query, onlyWithCode: true }, rows, now + 30_000)).toEqual([]);
  const withdrawn = sample(now + 60_000, first, { ...second, stale_period: true });
  expect(mergeItemOffers(rows, withdrawn)).toMatchObject([{ goodsId: 101 }]);
  const next = sample(now + 90_000, row(101, 210, "A", "new", "another"));
  expect(mergeItemOffers(rows, next)).toEqual(next.candidates);
  const conflicting = mergeItemOffers(original.candidates, {
    candidates: [original.candidates[0], { ...partial.candidates[0], goodsId: 104 }],
    invalidated: [],
  });
  expect(conflicting.find((offer) => offer.goodsId === 102)?.visitCode).toBeNull();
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
test("单品完整列表先筛选再按发布者选优，不串入其他物品", () => {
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
  const offers = itemOffers(request, candidates, now);
  expect(offers.map((x) => x.price)).toEqual([40, 39, 38, 37]);
  expect(offers[0]).toMatchObject({ uid: "A", price: 40, visitCode: null });
  const coded = itemOffers({ ...request, onlyWithCode: true }, candidates, now);
  expect(coded.map((x) => [x.uid, x.price, x.visitCode])).toEqual([
    ["D", 37, "D"],
    ["A", 36, "A"],
  ]);
});

test("单条星空码到期后只隐藏该码，按更新后的条件筛选和选优", () => {
  const { candidates } = collect(
    "asia",
    "crops",
    [list(row(1, 40, "A", "old"), row(1, 39, "A", "new", "other"))],
    catalog,
    now,
  );
  candidates[0].visitCodeExpiresAt = new Date(now).toISOString();
  const request = { ...selection, kind: "offers", category: "crops", itemId: 1 } as const;
  expect(itemOffers(request, candidates, now - 1)).toMatchObject([{ visitCode: "old" }]);
  expect(itemOffers(request, candidates, now)).toMatchObject([
    { uid: "A", price: 40, visitCode: null, visitCodeExpiresAt: null },
  ]);
  expect(itemOffers({ ...request, onlyWithCode: true }, candidates, now)).toMatchObject([
    { visitCode: "new", price: 39 },
  ]);
});

test("相同价格和星空码条件下，同一发布者保留最近采集的报价", () => {
  const group = (time: number, code: string) =>
    collect("asia", "crops", [list(row(1, 12, "A", code))], catalog, time).candidates;
  const q = { ...selection, kind: "offers", category: "crops", itemId: 1 } as const;
  const offers = itemOffers(q, [...group(now, "old"), ...group(now + 1000, "new")], now + 2000);
  expect(offers).toMatchObject([{ uid: "A", visitCode: "new" }]);
});

test("采集能力与新鲜度分别判断，本轮报价和星空码统计始终保留到截止时间", () => {
  const rows = list(row(1, 12, "A", "demo"));
  const { snapshot } = collect("asia", "crops", [rows], catalog, now);
  for (const canRefresh of [false, true]) {
    expect(currentBoard(snapshot, now, canRefresh)).toMatchObject({
      status: "fresh",
      canRefresh,
      items: [{ withCodeCount: 1, maxPriceWithCode: 12, maxPrice: 12 }],
    });
    const delayed = currentBoard(snapshot, now + marketInterval, canRefresh);
    expect(delayed).toMatchObject({
      status: "delayed",
      canRefresh,
      endsAt: snapshot.board.endsAt,
      items: [{ withCodeCount: 1, maxPriceWithCode: 12, maxPrice: 12 }],
    });
    expect(currentBoard(snapshot, now + 3 * marketInterval, canRefresh)).toEqual(delayed);
    expect(currentBoard(snapshot, Date.parse(snapshot.board.endsAt), canRefresh)).toBeUndefined();
  }
  const short = collect(
    "asia",
    "crops",
    [{ ...rows, cur_refresh_end_time: String(now / 1000 + 20) }],
    catalog,
    now,
  );
  expect(currentBoard(short.snapshot, now + 20_000, true)).toBeUndefined();
});

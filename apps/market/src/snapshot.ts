import { z } from "zod";
import type { GameServer } from "@loomix/schema/game-servers";
import {
  categoryNumber,
  marketInterval,
  type CropItem,
  type MarketBoard,
  type MarketCategory,
  type MarketOffer,
  type ShopItem,
} from "@loomix/schema/market";
import type { MarketCatalog } from "./catalog.ts";

export const regions = {
  cn: "prod_gf_cn",
  america: "prod_official_us",
  asia: "prod_official_asia",
  europe: "prod_official_eu",
  "tw-hk-mo": "prod_official_cht",
} as const satisfies Record<GameServer, string>;

const positive = z.int().positive();
const entry = z.object({
  publish_id: z.string().min(1),
  batch_id: z.int(),
  stale_period: z.boolean(),
  visit_code: z.string().max(128),
  publisher: z.object({
    uid: z.string().min(1).max(64),
    nickname: z.string().trim().min(1).max(160),
    region_name: z.string(),
  }),
  item: z.object({
    item_id: positive,
    price: z.int().nonnegative(),
    category_l1: z.int(),
    category_l2: z.int().nonnegative().nullish(),
  }),
});
export const upstreamList = z.object({
  cur_batch_id: z.int(),
  cur_refresh_end_time: z.string().regex(/^\d{10}$/),
  entries: entry.array().max(500),
});
export type SourceList = z.output<typeof upstreamList>;
export type Candidate = MarketOffer & { itemId: number; categoryL2Id: number | null };
export type Snapshot = {
  category: MarketCategory;
  board: MarketBoard<CropItem | ShopItem>;
  filterItemIds: number[] | null;
};
export type Collection = { snapshot: Snapshot; candidates: Candidate[]; unmapped: number };

export function aggregate(category: MarketCategory, rows: Candidate[], contacts: boolean) {
  const grouped = new Map<number, Candidate[]>();
  for (const row of rows) {
    const group = grouped.get(row.itemId) ?? [];
    group.push(row);
    grouped.set(row.itemId, group);
  }
  return Array.from(grouped, ([itemId, values]): CropItem | ShopItem => {
    const coded = contacts ? values.filter((v) => v.visitCode) : [];
    const prices = values.map((v) => v.price);
    const base = {
      itemId,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      publisherCount: new Set(values.map((v) => v.uid)).size,
      withCodeCount: contacts ? new Set(coded.map((v) => v.uid)).size : null,
    };
    if (category === "crops")
      return {
        ...base,
        maxPriceWithCode: coded.length ? Math.max(...coded.map((v) => v.price)) : null,
      };
    const sources = new Map(
      values.map(({ goodsId, categoryL2Id }) => [goodsId, { goodsId: goodsId!, categoryL2Id }]),
    );
    return { ...base, sources: [...sources.values()] };
  }).sort((a, b) => a.itemId - b.itemId);
}

export function collect(
  server: GameServer,
  category: MarketCategory,
  lists: SourceList[],
  catalog: MarketCatalog,
  asOf: number,
  contacts: boolean,
  filterItemIds: number[] | null = null,
): Collection {
  const first = lists[0];
  const end = Number(first?.cur_refresh_end_time) * 1000;
  if (!first || !Number.isSafeInteger(end) || end <= asOf) throw new Error("无效的行情截止时间");
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  let received = 0,
    expired = 0,
    unmapped = 0;
  for (const list of lists) {
    if (
      list.cur_batch_id !== first.cur_batch_id ||
      list.cur_refresh_end_time !== first.cur_refresh_end_time
    )
      throw new Error("行情批次不一致");
    for (const row of list.entries) {
      received++;
      const { item, publisher } = row;
      if (
        publisher.region_name !== regions[server] ||
        item.category_l1 !== (category === "crops" ? 0 : categoryNumber[category])
      )
        throw new Error("行情区服或品类不一致");
      if (row.stale_period || row.batch_id !== list.cur_batch_id) {
        expired++;
        continue;
      }
      const key = JSON.stringify([row.publish_id, item.item_id]);
      if (seen.has(key)) continue;
      seen.add(key);
      const goods = catalog.byGoods.get(item.item_id);
      const itemId =
        category === "crops"
          ? catalog.crops.has(item.item_id)
            ? item.item_id
            : null
          : goods?.category === category
            ? goods.itemId
            : null;
      if (!itemId) {
        unmapped++;
        continue;
      }
      candidates.push({
        itemId,
        goodsId: category === "crops" ? null : item.item_id,
        categoryL2Id: item.category_l2 || null,
        price: item.price,
        uid: publisher.uid,
        nickname: publisher.nickname,
        visitCode: contacts ? row.visit_code.trim() || null : null,
        visitCodeExpiresAt: null,
      });
    }
  }
  if (unmapped && unmapped >= candidates.length) throw new Error("商品映射异常");
  const until = (ms: number) => new Date(Math.min(end, asOf + ms)).toISOString();
  const board: MarketBoard<CropItem | ShopItem> = {
    status: "fresh",
    coverage: "sample",
    version: crypto.randomUUID(),
    batchId: String(first.cur_batch_id),
    refreshEndAt: new Date(end).toISOString(),
    asOf: new Date(asOf).toISOString(),
    validUntil: until(3 * marketInterval),
    contactUntil: contacts ? until(marketInterval) : null,
    sample: { received, expired, included: candidates.length },
    items: aggregate(category, candidates, contacts),
  };
  return {
    snapshot: { board, category, filterItemIds },
    candidates: contacts ? candidates : [],
    unmapped,
  };
}

export function emptySnapshot(category: MarketCategory, unsupported = false): Snapshot {
  return {
    category,
    filterItemIds: null,
    board: {
      status: unsupported ? "unsupported" : "unavailable",
      coverage: "sample",
      items: [],
      version: null,
      asOf: null,
      contactUntil: null,
      validUntil: null,
      batchId: null,
      refreshEndAt: null,
      sample: null,
    },
  };
}

export function withoutContacts(snapshot: Snapshot, delayed: boolean): Snapshot {
  const { board } = snapshot;
  return {
    ...snapshot,
    board: {
      ...board,
      status: delayed ? "delayed" : board.status,
      contactUntil: null,
      items: board.items.map((item) =>
        "maxPriceWithCode" in item
          ? { ...item, withCodeCount: null, maxPriceWithCode: null }
          : { ...item, withCodeCount: null },
      ),
    },
  };
}

export function currentSnapshot(snapshot: Snapshot, now: number, contacts: boolean) {
  const { board, category } = snapshot;
  if (!board.asOf) return snapshot;
  if (!board.validUntil || Date.parse(board.validUntil) <= now) return emptySnapshot(category);
  if (now >= Date.parse(board.asOf) + marketInterval || board.status === "delayed")
    return withoutContacts(snapshot, true);
  if (!contacts || !board.contactUntil || Date.parse(board.contactUntil) <= now)
    return withoutContacts(snapshot, false);
  return snapshot;
}

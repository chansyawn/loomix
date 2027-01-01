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
export type Candidate = MarketOffer & {
  itemId: number;
  categoryL2Id: number | null;
  publishId: string;
};
type Publication = Pick<Candidate, "itemId" | "goodsId" | "publishId">;
export type OfferChanges = { candidates: Candidate[]; invalidated: Publication[] };
export type Snapshot = {
  category: MarketCategory;
  board: MarketBoard<CropItem | ShopItem>;
  filterItemIds: number[] | null;
};
export type Collection = OfferChanges & { snapshot: Snapshot; unmapped: number };

// 一次查询可能同时命中同一玩家的多个商品，保留这一组供筛选和选优。
// 未再次出现的玩家继续保留。失效标记只撤销对应商品的那条发布。
export function mergeItemOffers(previous: Candidate[], changes: OfferChanges) {
  const updated = new Set(changes.candidates.map((row) => row.uid));
  const revoked = new Set(changes.invalidated.map(publicationKey));
  return previous
    .filter((row) => !updated.has(row.uid) && (!revoked.size || !revoked.has(publicationKey(row))))
    .concat(changes.candidates);
}

function publicationKey(row: Publication) {
  return JSON.stringify([row.publishId, row.goodsId ?? row.itemId]);
}

// 提前换批同样会清理明细，使用批次信息前必须确认响应归属。
export function checkListScope(
  server: GameServer,
  category: MarketCategory,
  list: SourceList,
  asOf: number,
) {
  const end = Number(list.cur_refresh_end_time) * 1000;
  if (!Number.isSafeInteger(end) || end <= asOf) throw new Error("无效的行情截止时间");
  const expected = category === "crops" ? 0 : categoryNumber[category];
  if (
    list.entries.some(
      ({ publisher, item }) =>
        publisher.region_name !== regions[server] || item.category_l1 !== expected,
    )
  )
    throw new Error("行情区服或品类不一致");
}

export function aggregate(category: MarketCategory, rows: Candidate[]) {
  const grouped = new Map<number, Candidate[]>();
  for (const row of rows) {
    const group = grouped.get(row.itemId) ?? [];
    group.push(row);
    grouped.set(row.itemId, group);
  }
  return Array.from(grouped, ([itemId, values]): CropItem | ShopItem => {
    const coded = values.filter((v) => v.visitCode);
    const prices = values.map((v) => v.price);
    const base = {
      itemId,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      publisherCount: new Set(values.map((v) => v.uid)).size,
      withCodeCount: new Set(coded.map((v) => v.uid)).size,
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
  filterItemIds: number[] | null = null,
): Collection {
  const first = lists[0];
  if (!first) throw new Error("缺少行情列表");
  const seen = new Map<string, Candidate>();
  const invalidated = new Map<string, Publication>();
  const lastSeenAt = new Date(asOf).toISOString();
  let received = 0,
    expired = 0,
    unmapped = 0;
  for (const list of lists) {
    checkListScope(server, category, list, asOf);
    if (
      list.cur_batch_id !== first.cur_batch_id ||
      list.cur_refresh_end_time !== first.cur_refresh_end_time
    )
      throw new Error("行情批次不一致");
    for (const row of list.entries) {
      received++;
      const { item, publisher } = row;
      if (row.batch_id !== list.cur_batch_id) {
        expired++;
        continue;
      }
      const goods = catalog.byGoods.get(item.item_id);
      const itemId =
        category === "crops"
          ? catalog.crops.has(item.item_id)
            ? item.item_id
            : null
          : goods?.category === category
            ? goods.itemId
            : null;
      if (row.stale_period) expired++;
      if (!itemId) {
        if (!row.stale_period) unmapped++;
        continue;
      }
      const publication = {
        itemId,
        goodsId: category === "crops" ? null : item.item_id,
        publishId: row.publish_id,
      };
      const key = publicationKey(publication);
      if (row.stale_period) {
        invalidated.set(key, publication);
        seen.delete(key);
        continue;
      }
      if (seen.has(key) || invalidated.has(key)) continue;
      seen.set(key, {
        ...publication,
        lastSeenAt,
        categoryL2Id: item.category_l2 || null,
        price: item.price,
        uid: publisher.uid,
        nickname: publisher.nickname,
        visitCode: row.visit_code.trim() || null,
        visitCodeExpiresAt: null,
      });
    }
  }
  const candidates = [...seen.values()];
  if (unmapped && unmapped >= candidates.length) throw new Error("商品映射异常");
  const refreshEndAt = new Date(Number(first.cur_refresh_end_time) * 1000).toISOString();
  const board: MarketBoard<CropItem | ShopItem> = {
    status: "fresh",
    coverage: "sample",
    version: crypto.randomUUID(),
    batchId: String(first.cur_batch_id),
    refreshEndAt,
    asOf: lastSeenAt,
    validUntil: refreshEndAt,
    contactUntil: refreshEndAt,
    sample: { received, expired, included: candidates.length },
    items: aggregate(category, candidates),
    checkedAt: {},
  };
  return {
    snapshot: { board, category, filterItemIds },
    candidates,
    invalidated: [...invalidated.values()],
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
      checkedAt: {},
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

function withoutContacts(snapshot: Snapshot): Snapshot {
  const { board } = snapshot;
  return {
    ...snapshot,
    board: {
      ...board,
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
  const current: Snapshot =
    now >= Date.parse(board.asOf) + marketInterval
      ? { ...snapshot, board: { ...board, status: "delayed" } }
      : snapshot;
  if (!contacts || !board.contactUntil || Date.parse(board.contactUntil) <= now)
    return withoutContacts(current);
  return current;
}

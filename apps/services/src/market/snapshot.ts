import { z } from "zod";
import type { GameServer } from "@loomix/schema/game-servers";
import {
  categoryNumber,
  marketInterval,
  regularInterval,
  type CropItem,
  type ActiveBoard,
  type MarketCategory,
  type MarketOffer,
  type MarketItem,
} from "@loomix/schema/market";
import type { MarketCatalog } from "@loomix/schema/market/catalog";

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
  goodsId: number | null;
  publishId: string;
};
type Publication = Pick<Candidate, "itemId" | "goodsId" | "publishId">;
export type OfferChanges = { candidates: Candidate[]; invalidated: Publication[] };
export type Snapshot = {
  category: MarketCategory;
  batchId: string;
  firstCollectedAt?: number;
  board: Omit<ActiveBoard<CropItem | MarketItem>, "canRefresh">;
  filterItemIds: number[] | null;
};
export type Collection = OfferChanges & {
  snapshot: Snapshot;
  sample: { received: number; expired: number; included: number };
  unmapped: number;
};

function groupCandidates<K extends "uid" | "itemId">(rows: Candidate[], key: K) {
  const groups = new Map<Candidate[K], Candidate[]>();
  for (const row of rows) {
    const group = groups.get(row[key]);
    if (group) group.push(row);
    else groups.set(row[key], [row]);
  }
  return groups;
}

// 同一发布的不同商品可能只命中一部分。新发布替换旧发布，明确撤回只移除对应商品。
export function mergeItemOffers(previous: Candidate[], changes: OfferChanges) {
  const updated = groupCandidates(changes.candidates, "uid");
  const replaced = new Set(changes.invalidated.map(publicationKey));
  for (const row of changes.candidates) replaced.add(publicationKey(row));
  const kept: Candidate[] = [];
  for (const row of previous) {
    if (replaced.has(publicationKey(row))) continue;
    const fresh = updated.get(row.uid);
    if (!fresh) {
      kept.push(row);
      continue;
    }
    const same = fresh.filter((other) => other.publishId === row.publishId);
    if (!same.length) continue;
    // 保留漏采商品的原价和采集时间，不将已经取消或更换的星空码带回列表。
    const keepCode = same.every((other) => other.visitCode === row.visitCode);
    kept.push({
      ...row,
      nickname: same[0].nickname,
      visitCode: keepCode ? row.visitCode : null,
      visitCodeExpiresAt: keepCode ? row.visitCodeExpiresAt : null,
    });
  }
  return kept.concat(changes.candidates);
}

function publicationKey(row: Publication) {
  return JSON.stringify([row.publishId, row.goodsId ?? row.itemId]);
}

// 提前换批同样会清理明细，使用批次信息前必须确认响应归属。
export function checkListScope(
  server: GameServer,
  category: MarketCategory,
  list: SourceList,
  updatedAt: number,
) {
  const end = Number(list.cur_refresh_end_time) * 1000;
  if (!Number.isSafeInteger(end) || end <= updatedAt) throw new Error("无效的行情截止时间");
  const expected = category === "crops" ? 0 : categoryNumber[category];
  if (
    list.entries.some(
      ({ publisher, item }) =>
        publisher.region_name !== regions[server] || item.category_l1 !== expected,
    )
  )
    throw new Error("行情区服或品类不一致");
}

export const shopCodeMinimum = 5;
const shopCodeWindow = 30 * 60_000;

// 同一玩家有多个商品时取最长有效期。按有效期降序取第五名，决定何时需要重新单查。
export function enoughCodesUntil(rows: Candidate[]) {
  const deadlines = new Map<string, number>();
  for (const row of rows) {
    if (!row.visitCode) continue;
    const until = Math.min(
      Date.parse(row.lastSeenAt) + shopCodeWindow,
      row.visitCodeExpiresAt ? Date.parse(row.visitCodeExpiresAt) : Infinity,
    );
    if (until > (deadlines.get(row.uid) ?? 0)) deadlines.set(row.uid, until);
  }
  if (deadlines.size < shopCodeMinimum) return;
  const until = [...deadlines.values()].sort((a, b) => b - a)[shopCodeMinimum - 1];
  return new Date(until).toISOString();
}

export function aggregate(category: MarketCategory, rows: Candidate[]) {
  const grouped = groupCandidates(rows, "itemId");
  return Array.from(grouped, ([itemId, values]): CropItem | MarketItem => {
    const coded = values.filter((v) => v.visitCode);
    const base = {
      itemId,
      publisherCount: new Set(values.map((v) => v.uid)).size,
      withCodeCount: new Set(coded.map((v) => v.uid)).size,
    };
    if (category === "crops")
      return {
        ...base,
        maxPrice: values.reduce((max, row) => Math.max(max, row.price), 0),
        maxPriceWithCode: coded.length
          ? coded.reduce((max, row) => Math.max(max, row.price), 0)
          : null,
      };
    if (base.withCodeCount < shopCodeMinimum) return base;
    return { ...base, enoughCodesUntil: enoughCodesUntil(coded) };
  }).sort((a, b) => a.itemId - b.itemId);
}

export function collect(
  server: GameServer,
  category: MarketCategory,
  lists: SourceList[],
  catalog: MarketCatalog,
  updatedAt: number,
  filterItemIds: number[] | null = null,
): Collection {
  const first = lists[0];
  if (!first) throw new Error("缺少行情列表");
  const seen = new Map<string, Candidate>();
  const invalidated = new Map<string, Publication>();
  const lastSeenAt = new Date(updatedAt).toISOString();
  let received = 0,
    expired = 0,
    unmapped = 0;
  for (const list of lists) {
    checkListScope(server, category, list, updatedAt);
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
  return {
    snapshot: {
      category,
      batchId: String(first.cur_batch_id),
      firstCollectedAt: updatedAt,
      filterItemIds,
      board: {
        status: "fresh",
        version: crypto.randomUUID(),
        updatedAt: lastSeenAt,
        endsAt: new Date(Number(first.cur_refresh_end_time) * 1000).toISOString(),
        items: aggregate(category, candidates),
        checkedAt: {},
      },
    },
    sample: { received, expired, included: candidates.length },
    candidates,
    invalidated: [...invalidated.values()],
    unmapped,
  };
}

// 按调度时段对齐，避免串行切服或快速重试让下次采集逐渐推迟。
export function collectionInterval(category: MarketCategory, first: number, now: number) {
  const start = Math.floor(first / marketInterval) * marketInterval;
  return category === "crops" && now < start + 3_600_000 ? marketInterval : regularInterval;
}

export function nextCollection(snapshot: Snapshot) {
  const updated = Date.parse(snapshot.board.updatedAt);
  // 按下一次调度所在阶段判断，首小时恰好结束时已改用整刻钟。
  const interval = collectionInterval(
    snapshot.category,
    snapshot.firstCollectedAt ?? updated,
    updated + marketInterval,
  );
  return (Math.floor(updated / interval) + 1) * interval;
}

// 快照只描述已采集的数据，补采能力在响应时按当前账号状态计算。
export function currentBoard(snapshot: Snapshot | undefined, now: number, canRefresh: boolean) {
  if (!snapshot || !(Date.parse(snapshot.board.endsAt) > now)) return;
  const { board } = snapshot;
  const next = nextCollection(snapshot);
  const status = now >= next ? "delayed" : board.status;
  return { ...board, status, canRefresh, nextCollectionAt: new Date(next).toISOString() };
}

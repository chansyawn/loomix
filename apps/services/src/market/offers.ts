import { compareMarketOffers, type MarketOffer } from "@loomix/schema/market";
import type { Candidate } from "./snapshot.ts";
import type { OfferQuery, RefreshQuery } from "@loomix/schema/market/request";

// 同一人可能发布多件映射到同一物品的商品。先筛选再选优，列表顺序由页面决定。
export function itemOffers(query: OfferQuery | RefreshQuery, candidates: Candidate[], now: number) {
  const best = new Map<string, Candidate>();
  for (const row of candidates) {
    if (row.itemId !== query.itemId) continue;
    const offer =
      row.visitCodeExpiresAt && !(Date.parse(row.visitCodeExpiresAt) > now)
        ? { ...row, visitCode: null, visitCodeExpiresAt: null }
        : row;
    if (query.onlyWithCode && !offer.visitCode) continue;
    const previous = best.get(row.uid);
    if (previous) {
      const order =
        compareMarketOffers(offer, previous, query.category) ||
        (offer.goodsId ?? 0) - (previous.goodsId ?? 0);
      if (order >= 0) continue;
    }
    best.set(row.uid, offer);
  }
  return Array.from(
    best.values(),
    ({ uid, nickname, lastSeenAt, price, visitCode, visitCodeExpiresAt }): MarketOffer => ({
      uid,
      nickname,
      lastSeenAt,
      price,
      visitCode,
      visitCodeExpiresAt,
    }),
  );
}

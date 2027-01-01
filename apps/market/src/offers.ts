import {
  cropPageSize,
  offerPageSize,
  type CropQuotes,
  type ItemOffers,
  type MarketOffer,
} from "@loomix/schema/market";
import type { Candidate } from "./snapshot.ts";
import type { OfferQuery } from "./request.ts";

function codedFirst(a: Candidate, b: Candidate) {
  return Number(!!b.visitCode) - Number(!!a.visitCode);
}
function stable(a: Candidate, b: Candidate) {
  return a.uid.localeCompare(b.uid) || (a.goodsId ?? 0) - (b.goodsId ?? 0);
}
function publicOffer({
  uid,
  nickname,
  lastSeenAt,
  price,
  goodsId,
  visitCode,
  visitCodeExpiresAt,
}: Candidate): MarketOffer {
  return { uid, nickname, lastSeenAt, price, goodsId, visitCode, visitCodeExpiresAt };
}

export function offerPage(
  query: OfferQuery,
  candidates: Candidate[],
  asOf: string,
  contactUntil: string,
): CropQuotes | ItemOffers {
  const { server, version, page, category, itemId, onlyWithCode } = query;
  const rows = candidates.filter(
    (row) => (!itemId || row.itemId === itemId) && (!onlyWithCode || row.visitCode),
  );
  const crop = category === "crops";
  rows.sort(
    crop
      ? (a, b) => a.itemId - b.itemId || b.price - a.price || codedFirst(a, b) || stable(a, b)
      : (a, b) => codedFirst(a, b) || a.price - b.price || stable(a, b),
  );
  const seen = new Set<string>();
  const distinct = rows.filter((row) => {
    const key = `${row.itemId}:${row.uid}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const base = { server, version, page, asOf, contactUntil };
  if (query.kind === "quotes") {
    if (query.asc)
      distinct.sort(
        (a, b) => a.itemId - b.itemId || a.price - b.price || codedFirst(a, b) || stable(a, b),
      );
    const end = page * cropPageSize;
    return {
      ...base,
      hasMore: distinct.length > end,
      matchedOfferCount: distinct.length,
      offers: distinct
        .slice(end - cropPageSize, end)
        .map((row) => ({ ...publicOffer(row), itemId: row.itemId, goodsId: null })),
    };
  }
  // 分页推荐保留第二位的星空码报价，完整列表保持价格顺序。
  if (!query.all && crop && !distinct[0]?.visitCode) {
    const index = distinct.findIndex((row) => row.visitCode);
    if (index > 1) distinct.splice(1, 0, ...distinct.splice(index, 1));
  }
  const end = page * offerPageSize;
  return {
    ...base,
    itemId: query.itemId,
    category,
    hasMore: !query.all && distinct.length > end,
    matchedPublisherCount: distinct.length,
    offers: (query.all ? distinct : distinct.slice(end - offerPageSize, end)).map(publicOffer),
  };
}

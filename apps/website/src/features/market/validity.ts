import {
  marketPrefix,
  marketInterval,
  marketUpdatedAt,
  type MarketBoard,
  type CropQuotes,
  type ItemOffers,
  type MarketOffer,
  type CropOverview,
  type ShopOverview,
  type RefreshedOffers,
} from "@loomix/schema/market";

type Timing = Pick<MarketBoard, "status" | "asOf" | "validUntil" | "contactUntil">;

export function boardTiming(boards: Timing[], now: number, justExpired: boolean) {
  let expires = Infinity;
  let refreshAt = now + 60_000;
  for (const board of boards) {
    for (const value of [board.contactUntil, board.validUntil])
      if (value) expires = Math.min(expires, Date.parse(value));
    // 到了采集时间就重读汇总，等待新版本时仍可使用本批报价。
    if (board.status === "fresh" && board.asOf) {
      const next = Date.parse(board.asOf) + marketInterval;
      if (next > now) refreshAt = Math.min(refreshAt, next);
    }
    // 上轮到期与下一轮写入之间可能有几秒空档，只在跨过边界时提前复查一次。
    if (justExpired && (board.status === "delayed" || board.status === "unavailable"))
      refreshAt = Math.min(refreshAt, now + 8000);
  }
  if (!(expires > now)) throw new Error("行情已过期");
  return { expires, refreshAt: Math.min(expires, refreshAt) };
}

export function validOfferPage(
  path: string,
  data: ItemOffers | CropQuotes,
  deadline: string,
  now: number,
) {
  const { pathname, searchParams } = new URL(path, "https://market.internal");
  const suffix =
    "category" in data ? data.category + "/" + data.itemId + "/offers" : "crops/offers";
  return (
    pathname === marketPrefix + data.server + "/" + suffix &&
    data.version === searchParams.get("version") &&
    data.page === Number(searchParams.get("page") ?? 1) &&
    (!searchParams.has("all") ||
      ("matchedPublisherCount" in data &&
        !data.hasMore &&
        data.matchedPublisherCount === data.offers.length)) &&
    data.contactUntil === deadline &&
    Date.parse(deadline) > now
  );
}
export function codeDeadline({ visitCodeExpiresAt }: MarketOffer, deadline: string) {
  return visitCodeExpiresAt && Date.parse(visitCodeExpiresAt) < Date.parse(deadline)
    ? visitCodeExpiresAt
    : deadline;
}

// 一张表只安排一次最近到期的清理。星空码提前到期时 UID 仍可用。
export function activeOffers(page: ItemOffers, codes: boolean, now: number) {
  let expires = Date.parse(page.contactUntil);
  const offers: MarketOffer[] = [];
  if (!(expires > now)) return { offers, expires };
  for (const offer of page.offers) {
    if (!offer.visitCode) {
      if (!codes) offers.push(offer);
      continue;
    }
    const until = Date.parse(codeDeadline(offer, page.contactUntil));
    if (until > now) {
      expires = Math.min(expires, until);
      offers.push(offer);
    } else if (!codes) {
      offers.push({ ...offer, visitCode: null, visitCodeExpiresAt: null });
    }
  }
  return { offers, expires };
}
export function retryTime(response: Response, now: number) {
  const value = response.headers.get("Retry-After") ?? "";
  const retry = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
  return Number.isFinite(retry) && retry > now ? retry : now + 60_000;
}

// 只更新匿名汇总，发布者身份始终不进入共享缓存。
export function updateOverview(data: CropOverview | ShopOverview, page: RefreshedOffers) {
  const { category, itemId, item, asOf, version } = page;
  if (data.server !== page.server || (item && item.itemId !== itemId)) return;
  const board =
    "crops" in data
      ? category === "crops"
        ? data.crops
        : undefined
      : category !== "crops"
        ? data[category]
        : undefined;
  if (
    !board ||
    board.version !== version ||
    board.contactUntil !== page.contactUntil ||
    !board.asOf ||
    asOf < marketUpdatedAt(board, itemId)!
  )
    return;
  const items = board.items.filter((row) => row.itemId !== itemId);
  if (item) items.push(item);
  items.sort((a, b) => a.itemId - b.itemId);
  return {
    ...data,
    [category]: {
      ...board,
      items,
      // 换版后复用冷却中的结果时，常规采集时间不能重启补采冷却。
      checkedAt: asOf === board.asOf ? board.checkedAt : { ...board.checkedAt, [itemId]: asOf },
    },
  };
}

import {
  marketPrefix,
  marketInterval,
  needsMarketCheck,
  marketUpdatedAt,
  type MarketBoard,
  type CropBoard,
  type ShopBoard,
  hasMarketData,
  type ItemOffers,
  type MarketOffer,
  type CropOverview,
  type ShopOverview,
  type RefreshedItem,
} from "@loomix/schema/market";

type Overview = CropOverview | ShopOverview;

// 换轮后弹窗可能仍开着。菜市只展示本轮的作物，商店中未分享的商品仍可补采。
export function currentMarketItem(board: CropBoard | ShopBoard | undefined, id: number) {
  if (!hasMarketData(board)) return;
  const quote = board.items.find((row) => row.itemId === id);
  if ("filterItemIds" in board && !quote && !board.filterItemIds?.includes(id)) return;
  return { board, quote };
}

// 详情页只补空报价。打开商店弹窗时，即使分类列表有少量分享，也先查一次单品。
export function canAutoCheck(
  current: ReturnType<typeof currentMarketItem>,
  id: number,
  now: number,
  source: "detail" | "offers" = "detail",
) {
  if (!current || !current.board.canRefresh || (source === "detail" && current.quote)) return false;
  const { board, quote } = current;
  return (
    now < Date.parse(board.endsAt) &&
    needsMarketCheck("filterItemIds" in board ? "crops" : "shop", !!quote, board.checkedAt[id], now)
  );
}

export function boardTiming(boards: MarketBoard[], now: number, attempt = 0) {
  let waiting = false;
  let expires = Infinity;
  let refreshAt = now + 60_000;
  for (const board of boards) {
    if (hasMarketData(board)) expires = Math.min(expires, Date.parse(board.endsAt));
    // 到了采集时间就重读汇总，等待新版本时仍可使用本批报价。
    if (board.status === "fresh") {
      const next = Date.parse(board.updatedAt) + marketInterval;
      if (next > now) refreshAt = Math.min(refreshAt, next);
    }
    if (
      board.status === "pending" ||
      (hasMarketData(board) &&
        board.canRefresh &&
        (board.status === "delayed" || Date.parse(board.updatedAt) + marketInterval <= now))
    )
      waiting = true;
  }
  if (!(expires > now)) throw new Error("行情已过期");
  if (waiting) refreshAt = Math.min(refreshAt, now + ([8000, 15000][attempt] ?? 30000));
  return {
    expires,
    refreshAt: Math.min(expires, refreshAt),
    attempt: waiting ? Math.min(2, attempt + 1) : 0,
  };
}

// 补采与明细都必须匹配发起请求时的区服、物品和快照。补采结果只更新匿名汇总。
export function validItemResult(
  path: string,
  data: ItemOffers | RefreshedItem,
  deadline: string,
  now: number,
) {
  const { pathname, searchParams } = new URL(path, "https://market.internal");
  const action = "offers" in data ? "offers" : "refresh";
  return (
    pathname === marketPrefix + [data.server, data.category, data.itemId, action].join("/") &&
    data.version === searchParams.get("version") &&
    Date.parse(deadline) > now &&
    Date.parse(data.updatedAt) < Date.parse(deadline) &&
    ("offers" in data
      ? data.endsAt === deadline && Array.isArray(data.offers)
      : data.item === null || data.item?.itemId === data.itemId)
  );
}

export function codeDeadline({ visitCodeExpiresAt }: MarketOffer, deadline: string) {
  return visitCodeExpiresAt && Date.parse(visitCodeExpiresAt) < Date.parse(deadline)
    ? visitCodeExpiresAt
    : deadline;
}

// 一张表只安排一次最近到期的清理。星空码提前到期时 UID 仍可用。
export function activeOffers(page: ItemOffers, codes: boolean, now: number) {
  let expires = Date.parse(page.endsAt);
  const offers: MarketOffer[] = [];
  if (!(expires > now)) return { offers, expires };
  for (const offer of page.offers) {
    if (!offer.visitCode) {
      if (!codes) offers.push(offer);
      continue;
    }
    const until = Date.parse(codeDeadline(offer, page.endsAt));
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

// 网络异常时只保留未到期的报价，停止补采，下一次成功重读后恢复。
export function delayedOverview(data: Overview, now: number) {
  function delayed<T extends MarketBoard>(board: T) {
    if (!hasMarketData(board)) return board;
    if (!(Date.parse(board.endsAt) > now)) return { status: "unavailable" } as const;
    return { ...board, status: "delayed" as const, canRefresh: false };
  }
  return "crops" in data
    ? { ...data, crops: delayed(data.crops) }
    : { ...data, clothing: delayed(data.clothing), furniture: delayed(data.furniture) };
}

// 补采不会换版。边缘缓存可能晚于单品请求返回，不能让旧汇总回退报价或提前解除冷却。
export function mergeOverview(current: Overview | null | undefined, next: Overview) {
  if (current?.server !== next.server) return next;
  function merge<T extends MarketBoard>(before: T, after: T): T {
    if (!hasMarketData(before) || !hasMarketData(after) || before.version !== after.version)
      return after;
    const keep = new Set<number>();
    for (const [key, stamp] of Object.entries(before.checkedAt)) {
      const id = Number(key);
      if (stamp > (after.checkedAt[id] ?? "")) keep.add(id);
    }
    if (!keep.size) return after;
    const checkedAt = { ...after.checkedAt };
    for (const id of keep) checkedAt[id] = before.checkedAt[id];
    // 单查为空也是有效结果，必须同时移除旧汇总里对应的报价。
    const items = [
      ...after.items.filter((item) => !keep.has(item.itemId)),
      ...before.items.filter((item) => keep.has(item.itemId)),
    ].sort((a, b) => a.itemId - b.itemId);
    return { ...after, checkedAt, items };
  }
  if ("crops" in next)
    return "crops" in current ? { ...next, crops: merge(current.crops, next.crops) } : next;
  if ("crops" in current) return next;
  return {
    ...next,
    clothing: merge(current.clothing, next.clothing),
    furniture: merge(current.furniture, next.furniture),
  };
}

// 只更新匿名汇总，发布者身份始终不进入共享缓存。
export function updateOverview(data: Overview, result: RefreshedItem) {
  const { category, itemId, item, updatedAt, version } = result;
  if (data.server !== result.server || (item && item.itemId !== itemId)) return;
  const board =
    "crops" in data
      ? category === "crops"
        ? data.crops
        : undefined
      : category !== "crops"
        ? data[category]
        : undefined;
  if (
    !hasMarketData(board) ||
    board.version !== version ||
    updatedAt < marketUpdatedAt(board, itemId)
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
      // 复用单查结果时，常规采集时间不能重启补采冷却。
      checkedAt: result.checkedAt
        ? { ...board.checkedAt, [itemId]: result.checkedAt }
        : board.checkedAt,
    },
  };
}

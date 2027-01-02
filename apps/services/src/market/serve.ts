import type { RefreshResult } from "./tasks.ts";
import {
  marketUpdatedAt,
  needsShopCheck,
  type CropItem,
  type CropOverview,
  type ShopBoard,
  type ShopOverview,
  type MarketBoard,
  type MarketCategory,
  type ItemOffers,
  type RefreshedItem,
} from "@loomix/schema/market";
import type { MarketCatalog } from "@loomix/schema/market/catalog";
import { itemOffers } from "./offers.ts";
import {
  json,
  problem,
  rateLimited,
  type RefreshQuery,
  type MarketQuery,
} from "@loomix/schema/market/request";
import { currentBoard, type Candidate, type Snapshot } from "./snapshot.ts";

export type BoardStore = {
  snapshot: (category: MarketCategory) => Snapshot | undefined;
  cropRetryAt?: () => number;
  candidates: (category: MarketCategory, itemId: number) => Candidate[];
  refresh: (query: RefreshQuery) => Promise<RefreshResult>;
  supported: () => boolean;
  canRefresh: () => boolean;
  catalog: MarketCatalog;
};

function ttl(boards: MarketBoard[], now: number) {
  let until = now + 60_000;
  for (const board of boards) {
    if (board.status !== "fresh" || !board.canRefresh || !board.nextCollectionAt) return 0;
    until = Math.min(until, Date.parse(board.endsAt), Date.parse(board.nextCollectionAt));
  }
  return Math.max(0, Math.floor((until - now) / 1000));
}

export async function serveMarket(q: MarketQuery, store: BoardStore, now = Date.now()) {
  const { server } = q;
  const supported = store.supported();
  if (q.kind === "crops" || q.kind === "shop") {
    const canRefresh = supported && store.canRefresh();
    const empty = { status: supported ? "unavailable" : "unsupported" } as const;
    if (q.kind === "crops") {
      const snapshot = supported ? store.snapshot("crops") : undefined;
      const board = currentBoard(snapshot, now, canRefresh);
      // 已知作物但尚无报价时，不能让汇总缓存遮住换轮后的首次重试。
      if (board && canRefresh && !board.items.length) {
        const retry = store.cropRetryAt?.() ?? Infinity;
        if (retry < Date.parse(board.nextCollectionAt))
          board.nextCollectionAt = new Date(retry).toISOString();
      }
      const result: CropOverview = {
        server,
        crops:
          board && snapshot && (board.items.length || snapshot.filterItemIds?.length)
            ? { ...board, items: board.items as CropItem[], filterItemIds: snapshot.filterItemIds }
            : canRefresh
              ? { status: "pending" }
              : empty,
      };
      return json(result, 200, ttl([result.crops], now));
    }
    function shopBoard(category: "furniture" | "clothing"): ShopBoard {
      const board = supported && currentBoard(store.snapshot(category), now, canRefresh);
      return board || (canRefresh ? { status: "pending" } : empty);
    }
    const result: ShopOverview = {
      server,
      furniture: shopBoard("furniture"),
      clothing: shopBoard("clothing"),
    };
    return json(result, 200, ttl([result.furniture, result.clothing], now));
  }

  if (!supported) return problem("disabled");
  const { category, itemId, version } = q;
  const mapped =
    category === "crops"
      ? store.catalog.crops.has(itemId)
      : store.catalog.byItem.get(itemId)?.category === category;
  if (!mapped) return problem("not_found");
  const snapshot = store.snapshot(category);
  if (snapshot?.board.version !== version || !(Date.parse(snapshot.board.endsAt) > now))
    return problem("refresh_required");

  const item = snapshot.board.items.find((row) => row.itemId === itemId);
  if (category === "crops" && !item && !snapshot.filterItemIds?.includes(itemId))
    return problem("not_found");

  // 校验版本后同步读取同一份汇总和明细，补采等待期间可能已有星空码失效。
  const details = (board: Snapshot["board"], at: number): ItemOffers => {
    return {
      server,
      category,
      itemId,
      version,
      updatedAt: marketUpdatedAt(board, itemId),
      endsAt: board.endsAt,
      offers: itemOffers(q, store.candidates(category, itemId), at),
    };
  };
  if (q.kind === "refresh") {
    if (!store.canRefresh()) return problem("unavailable");
    if (needsShopCheck(snapshot.board.checkedAt[itemId], now, item)) {
      const error = await store.refresh(q);
      if (typeof error === "object") {
        const scope =
          error.reason === "platform" || error.reason === "backoff" ? "platform" : "item";
        return rateLimited(scope, error.retryAt);
      }
      if (error) return problem(error);
    }
    if (!store.supported()) return problem("disabled");
    const board = store.snapshot(category)?.board;
    const at = Date.now();
    if (board?.version !== version || !(Date.parse(board.endsAt) > at))
      return problem("refresh_required");
    return json({
      ...details(board, at),
      checkedAt: board.checkedAt[itemId] ?? null,
      item: board.items.find((row) => row.itemId === itemId) ?? null,
    } satisfies RefreshedItem);
  }

  return json(details(snapshot.board, now));
}

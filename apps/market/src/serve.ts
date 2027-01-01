import {
  marketInterval,
  marketUpdatedAt,
  needsMarketCheck,
  type CropItem,
  type CropOverview,
  type ShopBoard,
  type ShopOverview,
  type MarketBoard,
  type MarketCategory,
  type ItemOffers,
  type RefreshedItem,
} from "@loomix/schema/market";
import type { MarketCatalog } from "./catalog.ts";
import { itemOffers } from "./offers.ts";
import {
  json,
  problem,
  rateLimited,
  type RefreshResult,
  type RefreshQuery,
  type MarketQuery,
} from "./request.ts";
import { currentBoard, type Candidate, type Snapshot } from "./snapshot.ts";

export type BoardStore = {
  snapshot: (category: MarketCategory) => Snapshot | undefined;
  candidates: (category: MarketCategory, version: string, itemId: number) => Promise<Candidate[]>;
  refresh: (query: RefreshQuery) => Promise<RefreshResult>;
  supported: () => boolean;
  canRefresh: () => boolean;
  catalog: MarketCatalog;
};

function ttl(boards: MarketBoard[], now: number) {
  let until = now + 60_000;
  for (const board of boards) {
    if (board.status !== "fresh" || !board.canRefresh) return 0;
    until = Math.min(until, Date.parse(board.endsAt), Date.parse(board.updatedAt) + marketInterval);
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
      return board || empty;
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

  const base = { server, category, itemId, version };
  if (q.kind === "refresh") {
    if (!store.canRefresh()) return problem("unavailable");
    if (
      !q.automatic ||
      needsMarketCheck(
        category === "crops" ? "crops" : "shop",
        !!item,
        snapshot.board.checkedAt[itemId],
        now,
      )
    ) {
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
    if (board?.version !== version || !(Date.parse(board.endsAt) > Date.now()))
      return problem("refresh_required");
    return json({
      ...base,
      updatedAt: marketUpdatedAt(board, itemId),
      checkedAt: board.checkedAt[itemId] ?? null,
      item: board.items.find((row) => row.itemId === itemId) ?? null,
    } satisfies RefreshedItem);
  }

  // 读取本轮报价无需上游会话。解密期间仍可能发生撤权、换批或单品补采。
  const stamp = snapshot.board.checkedAt[itemId];
  const rows = await store.candidates(category, version, itemId);
  if (!store.supported()) return problem("disabled");
  const latest = store.snapshot(category)?.board;
  const readAt = Date.now();
  if (
    latest?.version !== version ||
    !(Date.parse(latest.endsAt) > readAt) ||
    latest.checkedAt[itemId] !== stamp
  )
    return problem("refresh_required");
  return json({
    ...base,
    updatedAt: marketUpdatedAt(latest, itemId),
    endsAt: latest.endsAt,
    offers: itemOffers(q, rows, readAt),
  } satisfies ItemOffers);
}

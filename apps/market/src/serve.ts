import {
  marketInterval,
  type CropItem,
  type CropOverview,
  type ShopBoard,
  type ShopCategories,
  type ShopItem,
  type ShopOverview,
  type MarketCategory,
  type MarketProblem,
} from "@loomix/schema/market";
import type { MarketCatalog } from "./catalog.ts";
import { offerPage } from "./offers.ts";
import { json, problem, type RefreshQuery, type MarketQuery } from "./request.ts";
import { currentSnapshot, emptySnapshot, type Candidate, type Snapshot } from "./snapshot.ts";

export type BoardStore = {
  snapshot: (category: MarketCategory) => Snapshot | undefined;
  categories: () => ShopCategories | null;
  candidates: (category: MarketCategory, version: string, itemId?: number) => Promise<Candidate[]>;
  refresh: (query: RefreshQuery) => Promise<MarketProblem | undefined>;
  available: () => boolean;
  supported: boolean;
  catalog: MarketCatalog;
};

function ttl(snapshots: Snapshot[], now: number) {
  let until = now + 60_000;
  for (const { board } of snapshots) {
    if (board.status !== "fresh" || !board.validUntil || !board.asOf) return 0;
    until = Math.min(until, Date.parse(board.validUntil), Date.parse(board.asOf) + marketInterval);
    if (board.contactUntil) until = Math.min(until, Date.parse(board.contactUntil));
  }
  return Math.max(0, Math.floor((until - now) / 1000));
}

export async function serveMarket(q: MarketQuery, store: BoardStore, now = Date.now()) {
  const { server } = q;
  function snapshot(category: MarketCategory) {
    const data = store.supported ? store.snapshot(category) : undefined;
    return data
      ? currentSnapshot(data, now, store.available())
      : emptySnapshot(category, !store.supported);
  }
  if (q.kind === "crops") {
    const data = snapshot("crops");
    const result: CropOverview = {
      server,
      crops: {
        ...data.board,
        items: data.board.items as CropItem[],
        filterItemIds: data.filterItemIds,
      },
    };
    return json(result, 200, ttl([data], now));
  }
  if (q.kind === "shop") {
    const furniture = snapshot("furniture"),
      clothing = snapshot("clothing");
    const section = ({ board }: Snapshot): ShopBoard => ({
      ...board,
      items: board.items as ShopItem[],
    });
    const result: ShopOverview = {
      server,
      categories: store.supported ? store.categories() : null,
      furniture: section(furniture),
      clothing: section(clothing),
    };
    return json(result, 200, ttl([furniture, clothing], now));
  }
  if (!store.available() || !store.supported) return problem("disabled");
  const { category, itemId } = q;
  if (
    itemId &&
    (category === "crops"
      ? !store.catalog.crops.has(itemId)
      : store.catalog.byItem.get(itemId)?.category !== category)
  )
    return problem("not_found");
  const { board, filterItemIds } = snapshot(category);
  if (
    board.version !== q.version ||
    !board.contactUntil ||
    !board.asOf ||
    !board.batchId ||
    !board.refreshEndAt
  )
    return problem("refresh_required");
  if (q.kind === "refresh") {
    const posted = board.items.some((item) => item.itemId === q.itemId);
    if (category === "crops" && !posted && !filterItemIds?.includes(q.itemId))
      return problem("not_found");
    if (!q.ifEmpty || !posted) {
      const error = await store.refresh(q);
      if (error) return problem(error);
    }
  }
  const current = store.snapshot(category)?.board;
  if (current?.version !== q.version || !current.contactUntil || !current.asOf)
    return problem("refresh_required");
  const rows = await store.candidates(category, q.version, itemId);
  // 解密期间可能已经完成单品刷新、换批、凭据轮换或撤回。
  const latest = store.snapshot(category)?.board;
  if (
    !store.available() ||
    latest?.version !== q.version ||
    !latest.contactUntil ||
    Date.parse(latest.contactUntil) <= Date.now() ||
    (itemId
      ? latest.checkedAt[itemId] !== current.checkedAt[itemId]
      : JSON.stringify(latest.checkedAt) !== JSON.stringify(current.checkedAt))
  )
    return problem("refresh_required");
  const read = q.kind === "refresh" ? { ...q, kind: "offers" as const, page: 1 } : q;
  const asOf = itemId ? (current.checkedAt[itemId] ?? current.asOf) : current.asOf;
  const page = offerPage(read, rows, asOf, current.contactUntil);
  if (q.kind === "refresh")
    return json({
      ...page,
      item: current.items.find((item) => item.itemId === q.itemId) ?? null,
    });
  return json(page);
}

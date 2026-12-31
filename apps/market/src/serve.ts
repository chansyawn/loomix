import {
  marketInterval,
  type CropItem,
  type CropOverview,
  type ShopBoard,
  type ShopCategories,
  type ShopCategory,
  type ShopItem,
  type ShopOverview,
  type MarketCategory,
} from "@loomix/schema/market";
import type { MarketCatalog } from "./catalog.ts";
import { offerPage } from "./offers.ts";
import { json, problem, type LookupQuery, type MarketQuery } from "./request.ts";
import { currentSnapshot, emptySnapshot, type Candidate, type Snapshot } from "./snapshot.ts";

export type BoardStore = {
  snapshot: (category: MarketCategory) => Snapshot | undefined;
  categories: () => ShopCategories | null;
  candidates: (category: MarketCategory, version: string) => Promise<Candidate[]>;
  enqueue: (query: LookupQuery, batch: string, expires: number) => Response;
  contacts: boolean;
  lookup: boolean;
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
      ? currentSnapshot(data, now, store.contacts)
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
      lookupEnabled: !!board.contactUntil && store.lookup,
    });
    const result: ShopOverview = {
      server,
      categories: store.supported ? store.categories() : null,
      furniture: section(furniture),
      clothing: section(clothing),
    };
    return json(result, 200, ttl([furniture, clothing], now));
  }
  if (!store.contacts || !store.supported) return problem("disabled");
  const { category, itemId } = q;
  if (
    itemId &&
    (category === "crops"
      ? !store.catalog.crops.has(itemId)
      : store.catalog.byItem.get(itemId)?.category !== category)
  )
    return problem("not_found");
  const { board } = snapshot(category);
  if (
    board.version !== q.version ||
    !board.contactUntil ||
    !board.asOf ||
    !board.batchId ||
    !board.refreshEndAt
  )
    return problem("refresh_required");
  if (q.kind === "lookup") {
    const item = board.items.find((x) => x.itemId === itemId);
    if (
      !store.lookup ||
      (q.onlyWithCode ? (item?.withCodeCount ?? 0) > 0 : (item?.publisherCount ?? 0) >= 3)
    )
      return problem("disabled");
    return store.enqueue(
      q,
      board.batchId,
      Math.min(now + 2 * marketInterval, Date.parse(board.refreshEndAt)),
    );
  }
  const rows = await store.candidates(category, q.version);
  // 解密期间可能已经完成换批、凭据轮换或撤回。
  const latest = store.snapshot(category)?.board;
  if (
    latest?.version !== q.version ||
    !latest.contactUntil ||
    Date.parse(latest.contactUntil) <= Date.now()
  )
    return problem("refresh_required");
  return json(offerPage(q, rows, board.asOf, board.contactUntil));
}

export type Lookup = {
  server: string;
  category: ShopCategory;
  itemId: number;
  batch: string;
  expires: number;
  done: number;
};
export function addLookup(queue: Lookup[], q: LookupQuery, batch: string, expires: number) {
  const { server, category, itemId } = q;
  const same = queue.find(
    (x) =>
      x.server === server && x.category === category && x.itemId === itemId && x.batch === batch,
  );
  if (same?.done) return problem("rate_limited");
  if (!same) {
    if (queue.filter((x) => !x.done).length >= 20) return problem("rate_limited");
    queue.push({ server, category, itemId, batch, expires, done: 0 });
  }
  return json(
    {
      state: same ? "merged" : "queued",
      expiresAt: new Date(same?.expires ?? expires).toISOString(),
    },
    202,
  );
}

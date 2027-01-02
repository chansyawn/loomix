import type { GameServer } from "../common/game-servers.ts";

export const marketCategories = ["crops", "furniture", "clothing"] as const;
export type MarketCategory = (typeof marketCategories)[number];
export type ShopCategory = Exclude<MarketCategory, "crops">;
export type MarketItem = {
  itemId: number;
  publisherCount: number;
  withCodeCount: number;
  enoughCodesUntil?: string;
};
export type CropItem = MarketItem & { maxPrice: number; maxPriceWithCode: number | null };
export type EmptyBoard = { status: "pending" | "unavailable" | "unsupported" };
export type ActiveBoard<T extends MarketItem = MarketItem> = {
  status: "fresh" | "delayed";
  version: string;
  updatedAt: string;
  nextCollectionAt?: string;
  endsAt: string;
  canRefresh: boolean;
  checkedAt: Record<number, string>;
  items: T[];
};
export type MarketBoard<T extends MarketItem = MarketItem> = EmptyBoard | ActiveBoard<T>;
export type MarketStatus = MarketBoard["status"];
export type ActiveCropBoard = ActiveBoard<CropItem> & { filterItemIds: number[] | null };
export type CropBoard = EmptyBoard | ActiveCropBoard;
export type ShopBoard = MarketBoard;

export function hasMarketData<T extends MarketBoard>(
  board: T | undefined,
): board is Exclude<T, EmptyBoard> {
  return board?.status === "fresh" || board?.status === "delayed";
}

export type CropOverview = { server: GameServer; crops: CropBoard };
export type ShopOverview = {
  server: GameServer;
  furniture: ShopBoard;
  clothing: ShopBoard;
};
export type MarketOffer = {
  uid: string;
  nickname: string;
  lastSeenAt: string;
  price: number;
  visitCode: string | null;
  visitCodeExpiresAt: string | null;
};

// 同批次换版仍需保留单品冷却。最后一次有效更新取常规采集与补采中较新的一次。
export function marketUpdatedAt(
  board: Pick<ActiveBoard, "updatedAt" | "checkedAt">,
  itemId?: number,
) {
  const checked = itemId === undefined ? undefined : board.checkedAt[itemId];
  return checked && checked > board.updatedAt ? checked : board.updatedAt;
}

// 时间统一为 UTC ISO 字符串，直接按新到旧比较。价格反向时其他优先级保持不变。
export function compareMarketOffers(
  a: MarketOffer,
  b: MarketOffer,
  category: MarketCategory,
  ascending = false,
) {
  const coded = Number(!!b.visitCode) - Number(!!a.visitCode);
  const price = a.price - b.price;
  const order = category === "crops" ? (ascending ? price : -price) || coded : coded || price;
  if (order) return order;
  if (a.lastSeenAt !== b.lastSeenAt) return a.lastSeenAt > b.lastSeenAt ? -1 : 1;
  return a.uid.localeCompare(b.uid);
}

type ItemResult = {
  server: GameServer;
  category: MarketCategory;
  itemId: number;
  version: string;
  updatedAt: string;
};
export type ItemOffers = ItemResult & { endsAt: string; offers: MarketOffer[] };
export type RefreshedItem = ItemResult & {
  checkedAt: string | null;
  item: CropItem | MarketItem | null;
};

export type MarketProblem =
  | "invalid_request"
  | "not_found"
  | "disabled"
  | "refresh_required"
  | "rate_limited"
  | "unavailable";

export const marketPrefix = "/api/market/v1/";
const intervalMinutes = 5;
export const marketInterval = intervalMinutes * 60_000;
export const marketCron = `*/${intervalMinutes} * * * *`;
export const refreshBudget = 30_000;
export const refreshGatewayTimeout = refreshBudget + 5000;
export const limitScopeHeader = "X-Loomix-Limit-Scope";
export type LimitScope = "ip" | "platform" | "item";
export const regularInterval = 15 * 60_000;
export const shopCheckInterval = 15 * 60_000;

export function needsShopCheck(checkedAt: string | undefined, now: number, item?: MarketItem) {
  if (item?.enoughCodesUntil && now < Date.parse(item.enoughCodesUntil)) return false;
  return !checkedAt || now >= Date.parse(checkedAt) + shopCheckInterval;
}

export const categoryNumber = { furniture: 4, clothing: 5 } as const;

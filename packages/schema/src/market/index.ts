import type { GameServer } from "../common/game-servers.ts";

export const marketCategories = ["crops", "furniture", "clothing"] as const;
export type MarketCategory = (typeof marketCategories)[number];
export type ShopCategory = Exclude<MarketCategory, "crops">;
export type MarketItem = {
  itemId: number;
  publisherCount: number;
  minPrice: number;
  maxPrice: number;
  withCodeCount: number;
};
export type CropItem = MarketItem & { maxPriceWithCode: number | null };
export type GoodsSource = { goodsId: number; categoryL2Id: number | null };
export type ShopItem = MarketItem & { sources: GoodsSource[] };
export type EmptyBoard = { status: "pending" | "unavailable" | "unsupported" };
export type ActiveBoard<T extends MarketItem = MarketItem> = {
  status: "fresh" | "delayed";
  version: string;
  updatedAt: string;
  endsAt: string;
  canRefresh: boolean;
  checkedAt: Record<number, string>;
  items: T[];
};
export type MarketBoard<T extends MarketItem = MarketItem> = EmptyBoard | ActiveBoard<T>;
export type MarketStatus = MarketBoard["status"];
export type ActiveCropBoard = ActiveBoard<CropItem> & { filterItemIds: number[] | null };
export type CropBoard = EmptyBoard | ActiveCropBoard;
export type ShopBoard = MarketBoard<ShopItem>;

export function hasMarketData<T extends MarketBoard>(
  board: T | undefined,
): board is Exclude<T, EmptyBoard> {
  return board?.status === "fresh" || board?.status === "delayed";
}

export type ShopCategories = {
  id: 4 | 5;
  name: string;
  children: { id: number; name: string }[];
}[];
export type CropOverview = { server: GameServer; crops: CropBoard };
export type ShopOverview = {
  server: GameServer;
  categories: ShopCategories | null;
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
  item: CropItem | ShopItem | null;
};

export type MarketProblem =
  | "invalid_request"
  | "not_found"
  | "disabled"
  | "refresh_required"
  | "rate_limited"
  | "unavailable";

export const marketPrefix = "/api/market/v1/";
export const marketInterval = 5 * 60_000;
export const refreshCooldown = 30_000;
export const emptyRefreshCooldown = 2 * 60_000;

// 分类列表只覆盖部分商品。商店单品本轮查过一次后复用结果，空结果允许稍后再查。
export function needsMarketCheck(
  kind: "crops" | "shop",
  hasQuote: boolean,
  checkedAt: string | undefined,
  now: number,
) {
  if (hasQuote) return kind === "shop" && !checkedAt;
  return !checkedAt || now >= Date.parse(checkedAt) + emptyRefreshCooldown;
}
export const marketCron = "*/5 * * * *";
export const categoryNumber = { furniture: 4, clothing: 5 } as const;

import type { GameServer } from "../common/game-servers.ts";

export const marketCategories = ["crops", "furniture", "clothing"] as const;
export type MarketCategory = (typeof marketCategories)[number];
export type ShopCategory = Exclude<MarketCategory, "crops">;
export type MarketStatus = "fresh" | "delayed" | "unavailable" | "unsupported";
export type SampleStats = { received: number; expired: number; included: number };
export type MarketItem = {
  itemId: number;
  publisherCount: number;
  minPrice: number;
  maxPrice: number;
  withCodeCount: number | null;
};
export type CropItem = MarketItem & { maxPriceWithCode: number | null };
export type GoodsSource = { goodsId: number; categoryL2Id: number | null };
export type ShopItem = MarketItem & { sources: GoodsSource[] };
export type MarketBoard<T extends MarketItem = MarketItem> = {
  status: MarketStatus;
  version: string | null;
  asOf: string | null;
  validUntil: string | null;
  contactUntil: string | null;
  coverage: "sample";
  batchId: string | null;
  refreshEndAt: string | null;
  sample: SampleStats | null;
  items: T[];
  checkedAt: Record<number, string>;
};
export type CropBoard = MarketBoard<CropItem> & { filterItemIds: number[] | null };
export type ShopBoard = MarketBoard<ShopItem>;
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
  goodsId: number | null;
  visitCode: string | null;
  visitCodeExpiresAt: string | null;
};

// 同批次换版仍需保留单品冷却。最后一次有效更新取常规采集与补采中较新的一次。
export function marketUpdatedAt(board: Pick<MarketBoard, "asOf" | "checkedAt">, itemId?: number) {
  const checked = itemId === undefined ? undefined : board.checkedAt[itemId];
  return checked && board.asOf && checked > board.asOf ? checked : board.asOf;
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
  return a.uid.localeCompare(b.uid) || (a.goodsId ?? 0) - (b.goodsId ?? 0);
}

export type CropQuote = MarketOffer & { itemId: number; goodsId: null };
type OfferPage<T> = {
  server: GameServer;
  version: string;
  asOf: string;
  contactUntil: string;
  page: number;
  hasMore: boolean;
  offers: T[];
};
export type ItemOffers = OfferPage<MarketOffer> & {
  category: MarketCategory;
  itemId: number;
  matchedPublisherCount: number;
};
export type RefreshedOffers = ItemOffers & { item: CropItem | ShopItem | null };
export type CropQuotes = OfferPage<CropQuote> & { matchedOfferCount: number };
export type MarketProblem =
  | "invalid_request"
  | "not_found"
  | "disabled"
  | "refresh_required"
  | "rate_limited"
  | "unavailable";

export const marketPrefix = "/api/market/v1/";
export const offerPageSize = 3;
export const cropPageSize = 20;
export const marketInterval = 5 * 60_000;
export const refreshCooldown = 30_000;
export const emptyRefreshCooldown = 2 * 60_000;
export const marketCron = "*/5 * * * *";
export const categoryNumber = { furniture: 4, clothing: 5 } as const;

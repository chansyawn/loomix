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

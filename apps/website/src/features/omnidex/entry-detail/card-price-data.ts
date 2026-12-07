import { itemRecycleQuotes, type ShopRecycleQuote } from "@/features/shops/quotes";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import type { CatalogDetailData } from "./data";
import type { CatalogEntryDetail } from "./catalog-entry-detail";

export type CardPriceIndex = Partial<
  Record<number, { purchase: ShopPurchaseQuotes[] | undefined; recycle: ShopRecycleQuote[] }>
>;

export function catalogCardPrices(data: CatalogDetailData, model: CatalogEntryDetail) {
  const cards =
    model.category === "furniture" && model.detail.kind === "item"
      ? model.detail.recipes
      : model.category === "dishes" && model.detail.kind === "item"
        ? model.detail.record.recipeItems
        : model.category === "dressUp" && model.detail.kind === "appearance"
          ? model.detail.record.unlockCards
          : [];
  const prices: CardPriceIndex = {};
  const { recyclePrices, shops, items } = data.index.catalog;
  for (const { id } of cards) {
    const purchase = data.view.purchaseQuotes.get(id);
    const recycle = itemRecycleQuotes(recyclePrices, id, shops, items, data.index.image);
    if (purchase?.length || recycle.length) prices[id] = { purchase, recycle };
  }
  return prices;
}

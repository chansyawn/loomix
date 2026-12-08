import { recipeSlotItemIds } from "@loomix/schema/catalog";
import { indexItemRecycleQuotes, type ShopRecycleQuote } from "@/features/shops/quotes";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import type { CatalogDetailData } from "./data";
import type { CatalogEntryDetail } from "./catalog-entry-detail";

export type CardPriceIndex = Partial<
  Record<number, { purchase: ShopPurchaseQuotes[] | undefined; recycle: ShopRecycleQuote[] }>
>;

export function catalogCardPrices(data: CatalogDetailData, model: CatalogEntryDetail) {
  const dish =
    model.category === "dishes" && model.detail.kind === "item" ? model.detail.record : undefined;
  const cards =
    model.category === "furniture" && model.detail.kind === "item"
      ? model.detail.recipes
      : dish
        ? dish.recipeItems
        : model.category === "dressUp" && model.detail.kind === "appearance"
          ? model.detail.record.unlockCards
          : [];
  const prices: CardPriceIndex = {};
  const cardIds = new Set(cards.map(({ id }) => id));
  const ingredientIds = dish?.slots.flatMap(recipeSlotItemIds) ?? [];
  const ids = new Set([...cardIds, ...ingredientIds]);
  if (!ids.size) return prices;
  const { recyclePrices, shops, items } = data.index.catalog;
  const quotes = indexItemRecycleQuotes(recyclePrices, ids, shops, items, data.index.image);
  for (const id of ids) {
    const purchase = cardIds.has(id) ? data.view.purchaseQuotes.get(id) : undefined;
    const recycle = (quotes.get(id) ?? []).filter(
      ({ shop }) => cardIds.has(id) || shop.id === "glennsGoods",
    );
    if (purchase?.length || recycle.length) prices[id] = { purchase, recycle };
  }
  return prices;
}

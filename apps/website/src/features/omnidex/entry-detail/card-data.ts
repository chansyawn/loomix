import { recipeSlotItemIds } from "@loomix/schema/catalog";
import { indexItemRecycleQuotes, type ShopRecycleQuote } from "@/features/shops/quotes";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { sourceTreesForItem } from "../plants/model";
import type { CatalogDetailData } from "./data";
import type { CatalogEntryDetail } from "./catalog-entry-detail";

type CardSourceTree = {
  id: number;
  name: string;
  image: string | null;
  note?: string;
};

export type CardDetail = {
  purchase: ShopPurchaseQuotes[] | undefined;
  recycle: ShopRecycleQuote[];
  trees: CardSourceTree[];
};
export type CardDetailsIndex = Partial<Record<number, CardDetail>>;
export type IngredientRecycleIndex = Partial<Record<number, ShopRecycleQuote>>;

export function catalogCardDetails(data: CatalogDetailData, model: CatalogEntryDetail) {
  const dish =
    model.category === "dishes" && model.detail.kind === "item" ? model.detail.record : undefined;
  const cards =
    model.category === "furniture" && model.detail.kind === "item"
      ? model.detail.record.inspoCards
      : dish
        ? dish.recipeItems
        : model.category === "dressUp" && model.detail.kind === "appearance"
          ? model.detail.record.unlockCards
          : [];
  const cardDetails: CardDetailsIndex = {};
  const ingredientPrices: IngredientRecycleIndex = {};
  const ingredientIds = new Set(dish?.slots.flatMap(recipeSlotItemIds));
  const ids = new Set([...cards.map(({ id }) => id), ...ingredientIds]);
  if (!ids.size) return { cardDetails, ingredientPrices };

  const { recyclePrices, shops, items } = data.index.catalog;
  const quotes = indexItemRecycleQuotes(recyclePrices, ids, shops, items, data.index.image);
  for (const { id } of cards) {
    cardDetails[id] = {
      purchase: data.view.purchaseQuotes.get(id),
      recycle: quotes.get(id) ?? [],
      trees: sourceTreesForItem(data.view.plants, id).map(({ id, name, image, note }) => ({
        id,
        name,
        image,
        note,
      })),
    };
  }
  for (const id of ingredientIds) {
    const quote = quotes.get(id)?.find(({ shop }) => shop.id === "glennsGoods");
    if (quote) ingredientPrices[id] = quote;
  }
  return { cardDetails, ingredientPrices };
}

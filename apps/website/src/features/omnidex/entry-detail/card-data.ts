import { recipeSlotItemIds } from "@loomix/schema/catalog";
import { indexItemRecycleQuotes, type ShopRecycleQuote } from "@/features/shops/quotes";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { sourceTreesForItem } from "@/features/plants/model";
import {
  compactIngredientRecyclePrices,
  type IngredientRecycleQuotes,
} from "@/features/dishes/ingredient-prices";
import type { OmnidexDetailData } from "./data";
import type { OmnidexEntryDetail } from "./omnidex-entry-detail";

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

export function omnidexCardDetails(data: OmnidexDetailData, model: OmnidexEntryDetail) {
  const dish =
    model.category === "dishes" && model.detail.kind === "item" ? model.detail.record : undefined;
  const cards =
    model.category === "furniture" && model.detail.kind === "item"
      ? model.detail.record.inspoCards
      : dish
        ? dish.recipeItems
        : model.category === "clothing" && model.detail.kind === "appearance"
          ? model.detail.record.unlockCards
          : [];
  const cardDetails: CardDetailsIndex = {};
  const ingredientQuotes: IngredientRecycleQuotes = {};
  const ingredientIds = new Set(dish?.slots.flatMap(recipeSlotItemIds));
  const ids = new Set([...cards.map(({ id }) => id), ...ingredientIds]);
  if (!ids.size) return { cardDetails };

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
    if (quote) ingredientQuotes[id] = quote;
  }
  return { cardDetails, ingredientPrices: compactIngredientRecyclePrices(ingredientQuotes) };
}

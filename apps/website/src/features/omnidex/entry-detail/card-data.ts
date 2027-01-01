import type { GatheringSource } from "@loomix/schema/website-resources";
import { recipeSlotItemIds } from "@loomix/schema/catalog";
import { indexItemSellQuotes, type ShopSellQuote } from "@/features/shops/quotes";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import {
  compactIngredientSellPrices,
  type IngredientSellQuotes,
} from "@/features/dishes/ingredient-prices";
import type { OmnidexDetailData } from "./data";
import type { GiftBoxRelation } from "./gift-boxes";
import type { OmnidexEntryDetail } from "./model";

export type CardDetail = {
  purchase: ShopPurchaseQuotes[] | undefined;
  sell: ShopSellQuote[];
  gatheringSources?: GatheringSource[];
  sourceGiftBoxes?: GiftBoxRelation[];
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
  const ingredientQuotes: IngredientSellQuotes = {};
  const ingredientIds = new Set(dish?.slots.flatMap(recipeSlotItemIds));
  const ids = new Set([...cards.map(({ id }) => id), ...ingredientIds]);
  if (!ids.size) return { cardDetails };

  const quotes = indexItemSellQuotes(data.index.catalog, ids, data.index.image);
  for (const { id } of cards) {
    cardDetails[id] = {
      gatheringSources: data.gathering.byReward.get(id),
      sourceGiftBoxes: data.giftBoxes.byReward.get(id),
      purchase: data.view.purchaseQuotes.get(id),
      sell: quotes.get(id) ?? [],
    };
  }
  for (const id of ingredientIds) {
    const quote = quotes.get(id)?.find(({ shop }) => shop.id === "glennsGoods");
    if (quote) ingredientQuotes[id] = quote;
  }
  return { cardDetails, ingredientPrices: compactIngredientSellPrices(ingredientQuotes) };
}

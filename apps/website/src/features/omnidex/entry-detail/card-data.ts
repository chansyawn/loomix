import type { GatheringSources } from "@loomix/schema/website-resources";
import { recipeSlotItemIds } from "@loomix/schema/catalog";
import { indexItemSellQuotes, type ShopSellQuote } from "@/features/shops/quotes";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes";
import { sourceTreesForItem } from "@/features/plants/model";
import {
  compactIngredientSellPrices,
  type IngredientSellQuotes,
} from "@/features/dishes/ingredient-prices";
import type { OmnidexDetailData } from "./data";
import type { GiftBoxRelation } from "./gift-boxes";
import type { OmnidexEntryDetail } from "./model";
import { entrySummary, type EntrySummary } from "../data/entry";

type CardSourceTree = EntrySummary & {
  note?: string;
};

export type CardDetail = {
  purchase: ShopPurchaseQuotes[] | undefined;
  sell: ShopSellQuote[];
  trees: CardSourceTree[];
  gatheringSources?: GatheringSources;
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

  const { sellPrices, shops, items } = data.index.catalog;
  const quotes = indexItemSellQuotes(sellPrices, ids, shops, items, data.index.image);
  for (const { id } of cards) {
    cardDetails[id] = {
      gatheringSources: data.gathering.byReward.get(id),
      sourceGiftBoxes: data.giftBoxes.byReward.get(id),
      purchase: data.view.purchaseQuotes.get(id),
      sell: quotes.get(id) ?? [],
      trees: sourceTreesForItem(data.view.plants, id).map((tree) => ({
        ...entrySummary(tree),
        note: tree.note,
      })),
    };
  }
  for (const id of ingredientIds) {
    const quote = quotes.get(id)?.find(({ shop }) => shop.id === "glennsGoods");
    if (quote) ingredientQuotes[id] = quote;
  }
  return { cardDetails, ingredientPrices: compactIngredientSellPrices(ingredientQuotes) };
}

import { itemAliases } from "@/features/omnidex/data/listed-items";
import { loadPageView } from "@/features/resources/page-view";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import { hasCatalogItemDetail } from "@loomix/schema/website-resources";
import type { Catalog } from "@loomix/schema/catalog";
import type { FertilizerBlend } from "@loomix/schema/fertilizer-blend";
import {
  indexConceptImages,
  type ConceptImage,
  type ConceptImageIndex,
} from "@/features/omnidex/data/concept-images";
import { defaultShopId } from "@/features/shops/location";
import { indexItemSellQuotes } from "@/features/shops/quotes";
import { baseSellAmount } from "@/features/shops/sell-price";
import { indexFertilizer } from "@loomix/game/fertilizer";
import { fertilizerEffectDescriptions } from "./model";

export function withFertilizerDescriptions(catalog: Catalog, blend: FertilizerBlend): Catalog {
  const descriptions = new Map(
    blend.products.map(({ itemId, effect }) => [itemId, fertilizerEffectDescriptions[effect]()]),
  );
  return {
    ...catalog,
    items: catalog.items.map((item) => {
      const description = descriptions.get(item.id);
      return description ? { ...item, description } : item;
    }),
  };
}

export type FertilizerIcons = Record<
  "yield" | "vigor" | "maturity" | "output" | "time",
  ConceptImage | null
>;

// 图标编号与提取端 `fertilizerIcons` 一致。
function fertilizerIconIndex({ byId }: ConceptImageIndex["fertilizer"]): FertilizerIcons {
  return {
    yield: byId.get(1) ?? null,
    vigor: byId.get(2) ?? null,
    maturity: byId.get(3) ?? null,
    output: byId.get(4) ?? null,
    time: byId.get(5) ?? null,
  };
}

export function projectFertilizerData(
  blend: FertilizerBlend,
  catalog: Catalog,
  imageIndex: ImageIndex,
) {
  const image = createImageResolver(imageIndex);
  const index = indexFertilizer(blend);
  const icons = fertilizerIconIndex(indexConceptImages(imageIndex.conceptIcons, image).fertilizer);
  const ids = new Set(index.ingredients.keys());
  const quotes = indexItemSellQuotes(catalog, ids, image);
  const ingredients = catalog.items.flatMap((item) => {
    const ingredient = index.ingredients.get(item.id);
    if (!ingredient) return [];
    const quote = quotes.get(item.id)?.find(({ shop }) => shop.id === defaultShopId);
    const price = quote?.price;
    return [
      {
        id: item.id,
        name: item.name,
        ...itemAliases(item),
        image: image(item.image),
        listed: hasCatalogItemDetail(item),
        rarity: ingredient.rarity,
        effects: ingredient.effects,
        currency: quote?.currency,
        sellAmount: price && price.kind !== "ingredients" ? baseSellAmount(price) : null,
      },
    ];
  });
  const items = new Map(ingredients.map((item) => [item.id, item]));
  return { blend, index, items, icons };
}

export function projectFertilizerItem(
  data: FertilizerBlend,
  id: number,
  getIcons: () => ConceptImageIndex["fertilizer"],
) {
  const ingredient = data.ingredients.find(({ itemId }) => itemId === id);
  return {
    ingredient,
    product: data.products.find(({ itemId }) => itemId === id),
    icons: ingredient ? fertilizerIconIndex(getIcons()) : undefined,
  };
}

export type FertilizerData = ReturnType<typeof projectFertilizerData>;

export function loadFertilizerData() {
  return loadPageView<FertilizerData>("fertilizer/index");
}

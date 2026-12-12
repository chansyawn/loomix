import type { Item } from "./items.ts";

export const catalogCardKinds = ["inspoCard", "cookingRecipeItem", "appearanceUnlockCard"] as const;
export type CatalogCardKind = (typeof catalogCardKinds)[number];

export function catalogCardTarget(item: Item, items: ReadonlyMap<number, Item>) {
  switch (item.kind) {
    case "inspoCard": {
      const target = items.get(item.craftingRecipe.productItemId);
      if (target?.kind === "furniture") return { card: item, target };
      break;
    }
    case "cookingRecipeItem": {
      const target = items.get(item.dishId);
      if (target?.kind === "dish" && target.cookingRecipe) return { card: item, target };
      break;
    }
    case "appearanceUnlockCard": {
      const target = items.get(item.unlocksAppearanceId);
      if (target?.kind === "appearance") return { card: item, target };
      break;
    }
  }
}

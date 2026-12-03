import type { OmnidexIndexes } from "../data/indexes.ts";
import type { NamedImages } from "../data/concept-images.ts";
import type { DishItem, DishSeries } from "./model.ts";
import type { IngredientItem } from "../data/entry.ts";
import { type IngredientsData } from "../ingredients/model.ts";
import type { IngredientTagSource } from "../ingredients/tag-source.ts";

type DishProjection = {
  difficultyIcons?: NamedImages;
  cookwareIcons?: NamedImages;
  effectIcons?: NamedImages;
  series: DishSeries[];
  items: DishItem[];
};

export type DishesData = DishProjection & {
  ingredientTagSource: IngredientTagSource;
  ingredientItemsById: ReadonlyMap<number, IngredientItem>;
};
export type DishesBrowserData = DishesData & { ingredients: IngredientsData };

export function projectDishes({
  catalog,
  listed,
  icons,
  cookingItems,
  base,
  tagsFor,
}: OmnidexIndexes): DishProjection {
  return {
    difficultyIcons: icons.difficulties.byName,
    cookwareIcons: icons.cookware.byName,
    effectIcons: icons.effects.byName,
    items: listed
      .filter((item) => item.kind === "dish")
      .map((item) => ({
        ...base(item),
        recipeItems: cookingItems.byProduct.get(item.id) ?? [],
        difficulty: item.cooking?.difficulty ?? null,
        galaxyFlavor: tagsFor(item, "origins"),
        cookware: item.cooking?.cookware ?? null,
        strength: item.strength,
        effects:
          item.effects?.map((effect) => ({
            ...effect,
            icon: icons.effects.byId.get(effect.effectId) ?? null,
          })) ?? null,
        difficultyIcon: item.cooking?.difficultyId
          ? (icons.difficulties.byId.get(item.cooking.difficultyId) ?? null)
          : null,
        cookwareIcon: item.cooking?.cookwareId
          ? (icons.cookware.byId.get(item.cooking.cookwareId) ?? null)
          : null,
        tastes: item.cooking?.tastes ?? null,
        unlockCondition: item.cooking?.unlockCondition,
        chanceSource: item.cooking?.chanceSource ?? null,
        slots: item.cooking?.slots ?? [],
      })),
    series: catalog.collections
      .filter((group) => group.memberKind === "dish")
      .map((group) => ({ ...base(group), seriesName: group.name, dishIds: group.memberIds })),
  };
}

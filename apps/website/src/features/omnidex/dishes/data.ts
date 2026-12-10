import { readWebsiteView, websiteViews } from "@/features/resources/views";
import type { View } from "./search";
import { loadOmnidexIndexes } from "../data/load";
import type { OmnidexIndexes } from "../data/indexes";
import type { NamedImages } from "../data/concept-images";
import type { DishItem, DishSeries } from "./model";
import type { IngredientItem } from "../data/entry";
import {
  buildIngredientsData,
  projectIngredientBrowse,
  type IngredientBrowseData,
  type IngredientsData,
} from "../ingredients/model";
import type { IngredientTagSource } from "../ingredients/tag-source";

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
  cards,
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
        recipeItems: cards.byTarget.get(item.id) ?? [],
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

export function projectDishesBrowser(indexes: OmnidexIndexes): DishesBrowserData {
  const { ingredientTagSource, ingredientItemsById } = indexes;
  const dishes = projectDishes(indexes);
  return {
    ...dishes,
    ingredientTagSource,
    ingredientItemsById,
    ingredients: buildIngredientsData({ dishes, ingredientTagSource, ingredientItemsById }),
  };
}

export function projectDishesView(
  {
    ingredients,
    items,
    series,
    difficultyIcons,
    cookwareIcons,
    effectIcons,
    ingredientTagSource,
  }: DishesBrowserData,
  view: View,
) {
  return {
    items:
      view === "ingredients" ? [] : items.map((item) => ({ ...item, recipeItems: [], slots: [] })),
    series: view === "ingredients" ? [] : series,
    ingredients: {
      tagSource: ingredients.tagSource,
      itemsById: new Map<never, never>(),
      dishesByItemId: new Map<never, never>(),
      ingredientCandidatesByDishId:
        view === "items" ? ingredients.ingredientCandidatesByDishId : new Map<never, never>(),
    },
    ingredientBrowse: view === "ingredients" ? projectIngredientBrowse(ingredients) : undefined,
    difficultyIcons,
    cookwareIcons,
    effectIcons,
    ingredientTagSource,
    ingredientItemsById: new Map<never, never>(),
    viewCounts: {
      items: items.length,
      series: series.length,
      ingredients: ingredients.itemsById.size,
    },
  };
}

export async function loadDishes(
  view?: View,
): Promise<
  DishesBrowserData & { viewCounts?: Record<View, number>; ingredientBrowse?: IngredientBrowseData }
> {
  if (websiteViews && view)
    return readWebsiteView<ReturnType<typeof projectDishesView>>(`lists/dishes/${view}`);
  return projectDishesBrowser(await loadOmnidexIndexes());
}

import { readOmnidexTab } from "@/features/resources/views";
import type { OmnidexTabDocument } from "@loomix/schema/website-resources";
import type { View } from "./search";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { optionImages, type NamedImages } from "@/features/omnidex/data/concept-images";
import type { DishItem, DishSeries } from "./model";
import { cardSummary, imageSummary, type IngredientItem } from "@/features/omnidex/data/entry";
import {
  buildIngredientsData,
  ingredientTabRows,
  projectIngredientBrowse,
  projectIngredientTags,
  type IngredientsData,
} from "./ingredients/model";
import type { IngredientTagSource } from "./ingredients/tag-source";
import { unlockOption, effectValues } from "./presentation";
import { dishFacets } from "./query";
import { seriesPreview } from "@/features/omnidex/series-preview";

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
export type DishesBrowserData = DishProjection & {
  ingredients: IngredientsData;
};
export type DishesTab<V extends View = View> = OmnidexTabDocument<`dishes/${V}`>;

function cookingOption(id: number | null | undefined, label: string | null | undefined) {
  return id && label ? { value: String(id), label } : null;
}
export function projectDishes({
  catalog,
  listed,
  icons,
  cards,
  base,
  tagsFor,
}: OmnidexIndexes): DishProjection {
  return {
    difficultyIcons: optionImages(icons.difficulties.byId),
    cookwareIcons: optionImages(icons.cookware.byId),
    effectIcons: optionImages(icons.effects.byId),
    items: listed
      .filter((item) => item.kind === "dish")
      .map((item) => ({
        ...base(item),
        recipeItems: cards.byTarget.get(item.id) ?? [],
        difficulty: cookingOption(item.cookingRecipe?.difficultyId, item.cookingRecipe?.difficulty),
        galaxyFlavor: tagsFor(item, "origins"),
        cookware: cookingOption(item.cookingRecipe?.cookwareId, item.cookingRecipe?.cookware),
        strength: item.strength,
        effects:
          item.effects?.map((effect) => ({
            ...effect,
            icon: icons.effects.byId.get(effect.effectId) ?? null,
          })) ?? null,
        difficultyIcon: item.cookingRecipe?.difficultyId
          ? (icons.difficulties.byId.get(item.cookingRecipe.difficultyId) ?? null)
          : null,
        cookwareIcon: item.cookingRecipe?.cookwareId
          ? (icons.cookware.byId.get(item.cookingRecipe.cookwareId) ?? null)
          : null,
        tastes: item.cookingRecipe?.tastes ?? null,
        unlockCondition: item.cookingRecipe?.unlockCondition,
        chanceSource: item.cookingRecipe?.chanceSource ?? null,
        slots: item.cookingRecipe?.slots ?? [],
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
    ingredients: buildIngredientsData({ dishes, ingredientTagSource, ingredientItemsById }),
  };
}

const projectTab: {
  [V in View]: (source: DishesBrowserData, viewCounts: DishesTab["viewCounts"]) => DishesTab<V>;
} = {
  items: (data, viewCounts) => ({
    view: "items",
    viewCounts,
    rows: data.items.map((item) => ({
      ...cardSummary(item),
      difficulty: item.difficulty,
      tastes: item.tastes,
      galaxyFlavor: item.galaxyFlavor,
      cookware: item.cookware,
      unlock: unlockOption(item),
      effects: effectValues(item),
    })),
    facets: dishFacets(data, "items"),
    series: data.series.map(({ id, name, dishIds }) => ({ id, name, dishIds })),
    ingredientTags: projectIngredientTags(data.ingredients.tagSource),
    ingredientCandidates: [...data.ingredients.ingredientCandidatesByDishId],
  }),
  series: (data, viewCounts) => ({
    view: "series",
    viewCounts,
    rows: data.series.map((entry) => ({
      ...cardSummary(entry),
      description: entry.description,
      memberCount: entry.dishIds?.length ?? null,
      preview: entry.image ? [] : seriesPreview(entry.dishIds, data.items).map(imageSummary),
    })),
    facets: dishFacets(data, "series"),
  }),
  ingredients: ({ ingredients }, viewCounts) => ({
    view: "ingredients",
    viewCounts,
    rows: ingredientTabRows(projectIngredientBrowse(ingredients)),
    ingredientTags: projectIngredientTags(ingredients.tagSource),
  }),
};

export function projectDishesView<V extends View>(data: DishesBrowserData, view: V): DishesTab<V> {
  const { ingredients, items, series } = data;
  return projectTab[view](data, {
    items: items.length,
    series: series.length,
    ingredients: ingredients.itemsById.size,
  });
}

export function loadDishes<V extends View>(view: V): Promise<DishesTab<V>> {
  return readOmnidexTab(`dishes/${view}`);
}

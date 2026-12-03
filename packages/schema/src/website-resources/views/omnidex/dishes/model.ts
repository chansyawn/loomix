import type { CatalogEntrySummary } from "../data/entry.ts";
import type {
  CookingRecipe,
  DishEffect,
  RecipeSlot,
  UnlockCondition,
} from "@loomix/schema/catalog";
import type { ConceptImage } from "../data/concept-images.ts";
import type { CookingRecipeItemView } from "./recipe-items.ts";

export type DishItem = CatalogEntrySummary & {
  recipeItems: CookingRecipeItemView[];
  difficulty: string | null;
  galaxyFlavor: string[] | null;
  cookware: string | null;
  strength: number | null;
  difficultyIcon: ConceptImage | null;
  cookwareIcon: ConceptImage | null;
  effects: (DishEffect & { icon?: ConceptImage | null })[] | null;
  tastes: CookingRecipe["tastes"];
  unlockCondition: UnlockCondition | null | undefined;
  chanceSource: CookingRecipe["chanceSource"];
  slots: RecipeSlot[];
};

export type DishSeries = CatalogEntrySummary & {
  seriesName: string | null;
  dishIds: number[] | null;
};

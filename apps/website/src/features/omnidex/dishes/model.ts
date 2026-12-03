import type { CatalogEntrySummary } from "../data/entry";
import type {
  CookingRecipe,
  DishEffect,
  RecipeSlot,
  UnlockCondition,
} from "@loomix/schema/catalog";
import type { ConceptImage } from "../data/concept-images";
import type { CookingRecipeItemView } from "./recipe-items";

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

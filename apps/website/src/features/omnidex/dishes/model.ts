import type { Choice } from "../filter-types";
import type { CatalogEntrySummary } from "../data/entry";
import type {
  CookingRecipe,
  DishEffect,
  RecipeSlot,
  UnlockCondition,
} from "@loomix/schema/catalog";
import type { ConceptImage } from "../data/concept-images";
import type { CardView } from "../cards/data";

export type DishItem = CatalogEntrySummary & {
  recipeItems: CardView[];
  difficulty: Choice | null;
  galaxyFlavor: Choice[] | null;
  cookware: Choice | null;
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

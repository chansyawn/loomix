import type { Choice } from "@/features/omnidex/filters/filter-types";
import type { OmnidexEntrySummary } from "@/features/omnidex/data/entry";
import type {
  CookingRecipe,
  DishEffect,
  RecipeSlot,
  UnlockCondition,
} from "@loomix/schema/catalog";
import type { ConceptImage } from "@/features/omnidex/data/concept-images";
import type { CardView } from "@/features/omnidex/cards/data";

export type DishItem = OmnidexEntrySummary & {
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

export type DishSeries = OmnidexEntrySummary & {
  seriesName: string | null;
  dishIds: number[] | null;
};

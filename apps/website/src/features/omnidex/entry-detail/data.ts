import type { HairDyeing } from "@loomix/schema/hair-dyeing";
import { buildFlowerDyeing } from "@/features/hair-dyeing/model";
import type { createOmnidexIndex } from "../data/omnidex";
import { createOmnidexProjections } from "../data/projections";
import { buildIngredientsData, type IngredientsData } from "@/features/dishes/ingredients/model";
import { createMemberRelations } from "./member-relations";
import { indexGiftBoxes } from "./gift-boxes";
import { indexHangoutRewards } from "@/features/handbook/activities/hangouts/data";
import { indexGathering } from "@/features/handbook/activities/gathering/data";
import type { ConstructionData } from "@/features/construction/data";

export function createOmnidexDetailData(
  index: ReturnType<typeof createOmnidexIndex>,
  hairDyeing: HairDyeing,
  construction?: ConstructionData,
) {
  const view = createOmnidexProjections(index.indexes);
  let flowerDyeing: ReturnType<typeof buildFlowerDyeing> | undefined;
  let ingredients: IngredientsData | undefined;
  return {
    index,
    construction,
    view,
    giftBoxes: indexGiftBoxes(index.indexes),
    gathering: indexGathering(index.indexes),
    hangouts: indexHangoutRewards(index.indexes),
    ...createMemberRelations(index, () => view.plants),
    get flowerDyeing() {
      return (flowerDyeing ??= buildFlowerDyeing(
        hairDyeing,
        view.ingredientItemsById,
        index.tagIndex,
      ));
    },
    get ingredients() {
      return (ingredients ??= buildIngredientsData(view));
    },
  };
}

export type OmnidexDetailData = ReturnType<typeof createOmnidexDetailData>;

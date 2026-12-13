import type { HairDyeing } from "@loomix/schema/hair-dyeing";
import { buildFlowerDyeing } from "@/features/hair-dyeing/model";
import type { createOmnidexIndex } from "../data/omnidex";
import { createOmnidexProjections } from "../data/projections";
import { buildIngredientsData, type IngredientsData } from "@/features/dishes/ingredients/model";
import { createMemberRelations } from "./member-relations";

export function createOmnidexDetailData(
  index: ReturnType<typeof createOmnidexIndex>,
  hairDyeing: HairDyeing,
) {
  const view = createOmnidexProjections(index.indexes);
  let flowerDyeing: ReturnType<typeof buildFlowerDyeing> | undefined;
  let ingredients: IngredientsData | undefined;
  return {
    index,
    view,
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

import type { createOmnidexIndex } from "../data/omnidex";
import { createOmnidexProjections } from "../data/projections";
import { buildIngredientsData, type IngredientsData } from "@/features/dishes/ingredients/model";
import { createMemberRelations } from "./member-relations";

export function createOmnidexDetailData(index: ReturnType<typeof createOmnidexIndex>) {
  const view = createOmnidexProjections(index.indexes);
  let ingredients: IngredientsData | undefined;
  return {
    index,
    view,
    memberRelations: createMemberRelations(index, () => view.plants),
    get ingredients() {
      return (ingredients ??= buildIngredientsData(view));
    },
  };
}

export type OmnidexDetailData = ReturnType<typeof createOmnidexDetailData>;

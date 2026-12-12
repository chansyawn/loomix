import type { createOmnidexIndex } from "../data/omnidex";
import { createOmnidexProjections } from "../data/projections";
import { buildIngredientsData, type IngredientsData } from "@/features/dishes/ingredients/model";
import { createRelatedNavigation } from "./detail-navigation-model";

export function createOmnidexDetailData(index: ReturnType<typeof createOmnidexIndex>) {
  const view = createOmnidexProjections(index.indexes);
  let ingredients: IngredientsData | undefined;
  let navigation: ReturnType<typeof createRelatedNavigation> | undefined;
  return {
    index,
    view,
    relatedNavigationFor(id: number) {
      navigation ??= createRelatedNavigation(index.catalog, index.byId, () => view.plants);
      return navigation(id);
    },
    get ingredients() {
      return (ingredients ??= buildIngredientsData(view));
    },
  };
}

export type OmnidexDetailData = ReturnType<typeof createOmnidexDetailData>;

import type { createCatalogIndex } from "../data/catalog";
import { createOmnidexProjections } from "../data/projections";
import { buildIngredientsData, type IngredientsData } from "../ingredients/model";
import { createRelatedNavigation } from "./detail-navigation-model";

export function createCatalogDetailData(index: ReturnType<typeof createCatalogIndex>) {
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

export type CatalogDetailData = ReturnType<typeof createCatalogDetailData>;

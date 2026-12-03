import type { createCatalogIndex } from "../data/catalog.ts";
import { createOmnidexProjections } from "../data/projections.ts";
import { buildIngredientsData, type IngredientsData } from "../ingredients/model.ts";
import { createRelatedNavigation } from "./detail-navigation-model.ts";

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

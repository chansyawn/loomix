import { indexConceptImages } from "./concept-images.ts";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import {
  createRecordTagResolver,
  type Catalog,
  type Collection,
  type ListedItem,
} from "@loomix/schema/catalog";
import { createGameplayTagIndex, tagLabel } from "@loomix/schema/gameplay-tags";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import { catalogCategory, hasCatalogItemDetail, toOmnidexView } from "../omnidex-view";
export { hasCatalogItemDetail };
import { createOmnidexTagFilter, type TagTreePolicy } from "./tags";
import { buildIngredientsData, type IngredientsData } from "../ingredients/model";
import { createRelatedNavigation } from "./detail-navigation-model";

export const categoryNames = {
  furniture: "家具",
  clothing: "服饰",
  neighborOutfit: "友邻服饰",
  creatures: "生物",
  plants: "植物",
  dishes: "烹饪",
  miscellaneous: "杂物",
};

export type ListedEntry =
  | Exclude<ListedItem, { kind: "inspoCard" | "cookingRecipeItem" }>
  | Collection;

export function createOmnidexCatalog(
  catalog: Catalog,
  imageIndex: ImageIndex,
  gameplayTags: GameplayTags,
  options: { tagPolicy?: TagTreePolicy } = {},
) {
  const image = createImageResolver(imageIndex);
  const tagIndex = createGameplayTagIndex(gameplayTags.tags);
  const tagsFor = createRecordTagResolver(tagIndex);
  const items = catalog.items.filter(hasCatalogItemDetail);
  const row = (record: ListedEntry) => {
    const tagIds = "tagIds" in record ? record : { tagIds: [] };
    return {
      id: record.id,
      name: record.name,
      description: record.description,
      image: image(record.image),
      quality: record.quality,
      category: catalogCategory(record),
      colors: tagsFor(tagIds, "colors").map(tagLabel),
      materials: tagsFor(tagIds, "materials").map(tagLabel),
      styles: tagsFor(tagIds, "styles").map(tagLabel),
      record,
    };
  };
  const rows = [...items, ...catalog.collections].map(row).sort((a, b) => a.id - b.id);
  const byId = new Map(rows.map((entry) => [entry.id, entry]));
  const icons = indexConceptImages(imageIndex.conceptIcons, image);
  const view = toOmnidexView(catalog, imageIndex, tagIndex, image, icons);
  let ingredients: IngredientsData | undefined;
  let navigation: ReturnType<typeof createRelatedNavigation> | undefined;
  return {
    catalog,
    tagIndex,
    image,
    tags: createOmnidexTagFilter(gameplayTags.tags, tagIndex, items, options.tagPolicy, icons),
    rows,
    byId,
    view,
    relatedNavigationFor(id: number) {
      navigation ??= createRelatedNavigation(catalog, byId, view.plants);
      return navigation(id);
    },
    get ingredients() {
      return (ingredients ??= buildIngredientsData(view));
    },
  };
}
export type OmnidexCatalog = ReturnType<typeof createOmnidexCatalog>;
export type CatalogEntryRow = OmnidexCatalog["rows"][number];

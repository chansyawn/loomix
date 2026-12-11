import type { ImageIndex } from "@loomix/schema/assets";
import {
  hasCatalogItemDetail,
  type Catalog,
  type Collection,
  type ListedItem,
} from "@loomix/schema/catalog";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import { createOmnidexIndexes } from "./indexes";
import { catalogCategory } from "../category";
export { hasCatalogItemDetail };
import { createOmnidexTagFilter, type TagTreePolicy } from "../tags";

export { categoryNames } from "../category.ts";

export type ListedEntry =
  | Exclude<
      ListedItem,
      {
        kind: "inspoCard" | "cookingRecipeItem" | "appearanceUnlockCard" | "neighborHouseBlueprint";
      }
    >
  | Collection;

export function createCatalogIndex(
  catalog: Catalog,
  imageIndex: ImageIndex,
  gameplayTags: GameplayTags,
  options: { tagPolicy?: TagTreePolicy; publicTagIds?: ReadonlySet<number> } = {},
) {
  const tagIndex = createGameplayTagIndex(gameplayTags.tags, options.publicTagIds);
  const indexes = createOmnidexIndexes(catalog, imageIndex, tagIndex);
  const { image, tagsFor, base, listed } = indexes;
  const row = (record: ListedEntry) => {
    const tagIds = "tagIds" in record ? record : { tagIds: [] };
    return {
      ...base(record),
      category: catalogCategory(record),
      colors: tagsFor(tagIds, "colors") ?? [],
      materials: tagsFor(tagIds, "materials") ?? [],
      styles: tagsFor(tagIds, "styles") ?? [],
      record,
    };
  };
  const records = new Map([...listed, ...catalog.collections].map((record) => [record.id, record]));
  const rowCache = new Map<number, ReturnType<typeof row>>();
  const byId = {
    get(id: number) {
      const cached = rowCache.get(id);
      if (cached) return cached;
      const record = records.get(id);
      if (!record) return;
      const result = row(record);
      rowCache.set(id, result);
      return result;
    },
  };
  let rows: ReturnType<typeof row>[] | undefined;
  let tags: ReturnType<typeof createOmnidexTagFilter> | undefined;
  return {
    indexes,
    catalog,
    tagIndex,
    image,
    get tags() {
      return (tags ??= createOmnidexTagFilter(
        gameplayTags.tags,
        tagIndex,
        listed,
        options.tagPolicy,
        indexes.icons,
      ));
    },
    get rows() {
      return (rows ??= [...records.keys()]
        .sort((left, right) => left - right)
        .map((id) => byId.get(id)!));
    },
    byId,
  };
}
export type CatalogIndex = ReturnType<typeof createCatalogIndex>;
export type CatalogEntryRow = CatalogIndex["rows"][number];

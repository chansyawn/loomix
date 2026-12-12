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
import { omnidexCategory } from "../category";
export { hasCatalogItemDetail };
import { createOmnidexTagFilter } from "../tags";

export { categoryNames } from "../category.ts";

export type ListedEntry =
  | Exclude<
      ListedItem,
      {
        kind: "inspoCard" | "cookingRecipeItem" | "appearanceUnlockCard" | "neighborHouseBlueprint";
      }
    >
  | Collection;

export function createOmnidexIndex(
  catalog: Catalog,
  imageIndex: ImageIndex,
  gameplayTags: GameplayTags,
  options: { publicTagIds?: ReadonlySet<number> } = {},
) {
  const tagIndex = createGameplayTagIndex(gameplayTags.tags, options.publicTagIds);
  const indexes = createOmnidexIndexes(catalog, imageIndex, tagIndex);
  const { image, tagsFor, base, listed } = indexes;
  const row = (record: ListedEntry) => {
    const tagIds = "tagIds" in record ? record : { tagIds: [] };
    return {
      ...base(record),
      category: omnidexCategory(record),
      colors: tagsFor(tagIds, "colors") ?? [],
      materialTags: tagsFor(tagIds, "materialTags") ?? [],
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
      return (tags ??= createOmnidexTagFilter(tagIndex, listed, indexes.icons));
    },
    get rows() {
      return (rows ??= [...records.keys()]
        .sort((left, right) => left - right)
        .map((id) => byId.get(id)!));
    },
    byId,
  };
}
export type OmnidexIndex = ReturnType<typeof createOmnidexIndex>;
export type OmnidexEntryRow = OmnidexIndex["rows"][number];

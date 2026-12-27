import type { SeasonMarks } from "@/features/seasons/relations";
import type { ImageIndex } from "@loomix/schema/assets";
import {
  hasCatalogItemDetail,
  isListedItem,
  type Catalog,
  type Collection,
} from "@loomix/schema/catalog";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import { createOmnidexIndexes, type OmnidexIndexes } from "./indexes";
import { omnidexCategory } from "../category";
export { hasCatalogItemDetail };
import { createOmnidexTagFilter } from "../filters/tags";

export { categoryNames } from "../category.ts";

type OmnidexDetailEntry = OmnidexIndexes["detailItems"][number] | Collection;

export function createOmnidexIndex(
  catalog: Catalog,
  imageIndex: ImageIndex,
  gameplayTags: GameplayTags,
  options: { publicTagIds?: ReadonlySet<number>; seasons?: SeasonMarks } = {},
) {
  const tagIndex = createGameplayTagIndex(gameplayTags.tags, options.publicTagIds);
  const indexes = createOmnidexIndexes(catalog, imageIndex, tagIndex, options.seasons);
  const { image, base, detailItems } = indexes;
  const browseItems = catalog.items.filter(isListedItem).sort((left, right) => left.id - right.id);
  const row = (record: OmnidexDetailEntry) => ({
    ...base(record),
    category: omnidexCategory(record),
    record,
  });
  const records = new Map(
    [...detailItems, ...catalog.collections].map((record) => [record.id, record]),
  );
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
    browseItems,
    catalog,
    tagIndex,
    image,
    get tags() {
      return (tags ??= createOmnidexTagFilter(tagIndex, browseItems));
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

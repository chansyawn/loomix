import { projectTagFacet } from "@/features/omnidex/data/tag-facets";
import { withCardAliases } from "@/features/omnidex/cards/data";
import { loadPageView } from "@/features/resources/page-view";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import type { IngredientItem } from "@/features/omnidex/data/entry";
import type { FurnitureItem, FurnitureMaterialUse, FurnitureSet } from "./model";

export type FurnitureList = {
  sets: FurnitureSet[];
  items: Omit<FurnitureItem, "inspoCards">[];
};

export type FurnitureData = Omit<FurnitureList, "items"> & { items: FurnitureItem[] };

export type FurnitureDetailData = FurnitureData & {
  ingredientItemsById: ReadonlyMap<number, IngredientItem>;
};

export function projectFurnitureList({ items, sets }: FurnitureData): FurnitureList {
  return {
    sets,
    items: items.map(({ inspoCards, ...item }) => withCardAliases(item, inspoCards)),
  };
}

export function projectFurniture({
  catalog,
  detailItems,
  cards,
  base,
  tagsFor,
  tagIndex,
}: OmnidexIndexes): FurnitureData {
  return {
    items: detailItems
      .filter((item) => item.kind === "furniture")
      .map((item) => ({
        ...base(item),
        classificationTags: projectTagFacet(tagIndex, item.tagIds, "家具"),
        furnitureType: item.furnitureType,
        size: item.size,
        areaLoad: item.areaLoad,
        colors: tagsFor(item, "colors"),
        materialTags: tagsFor(item, "materialTags"),
        inspoCards: cards.inspoByTarget.get(item.id) ?? [],
      })),
    sets: catalog.collections
      .filter((group) => group.memberKind === "furniture")
      .map((group) => ({ ...base(group), seriesName: group.name, componentIds: group.memberIds })),
  };
}

export function indexFurnitureUses(data: FurnitureData) {
  const furnitureUsesByMaterialId = new Map<number, FurnitureMaterialUse[]>();
  for (const furniture of data.items) {
    const uses = new Map<number, FurnitureMaterialUse["recipes"]>();
    for (const card of furniture.inspoCards)
      for (const { itemId, quantity } of card.craftingMaterials ?? []) {
        const recipes = uses.get(itemId) ?? [];
        recipes.push({ id: card.id, quantity });
        uses.set(itemId, recipes);
      }
    for (const [itemId, recipes] of uses) {
      const entries = furnitureUsesByMaterialId.get(itemId) ?? [];
      entries.push({ furniture, recipes });
      furnitureUsesByMaterialId.set(itemId, entries);
    }
  }
  return furnitureUsesByMaterialId;
}

export function loadFurniture() {
  return loadPageView<FurnitureList>("furniture/index");
}

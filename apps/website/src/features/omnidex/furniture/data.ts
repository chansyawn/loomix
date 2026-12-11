import { projectTagFacet } from "../data/tag-facets";
import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexIndexes } from "../data/indexes";
import type { NamedImages } from "../data/concept-images";
import type { IngredientItem } from "../data/entry";
import type { FurnitureItem, FurnitureMaterialUse, FurnitureSet } from "./model";
import { formatFurnitureSize } from "./size";

export type FurnitureData = {
  publicSlotIds?: readonly number[];
  categoryIcons?: NamedImages;
  typeIcons?: NamedImages;
  publicTypeIds?: readonly number[];
  sets: FurnitureSet[];
  items: FurnitureItem[];
};

export type FurnitureDetailData = FurnitureData & {
  ingredientItemsById?: ReadonlyMap<number, IngredientItem>;
};

export function projectFurniture({
  catalog,
  listed,
  icons,
  cards,
  base,
  tagsFor,
  tagIndex,
}: OmnidexIndexes): FurnitureData {
  return {
    categoryIcons: icons.tabs.get(4)?.byName,
    typeIcons: icons.furnitureTypes.byName,
    items: listed
      .filter((item) => item.kind === "furniture")
      .map((item) => ({
        ...base(item),
        classificationTags: projectTagFacet(tagIndex, item.tagIds, "家具"),
        furnitureType: item.furnitureType,
        size: item.size && formatFurnitureSize(item.size),
        colors: tagsFor(item, "colors"),
        materials: tagsFor(item, "materials"),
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
      for (const { itemId, quantity } of card.materials ?? []) {
        const recipes = uses.get(itemId) ?? [];
        recipes.push({ id: card.id, name: card.name, quantity });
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

export async function loadFurniture() {
  return readWebsiteView<ReturnType<typeof projectFurniture>>("lists/furniture");
}

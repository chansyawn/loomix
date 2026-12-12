import { projectTagFacet } from "@/features/omnidex/data/tag-facets";
import { readWebsiteView } from "@/features/resources/views";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import { optionImages, type NamedImages } from "@/features/omnidex/data/concept-images";
import type { IngredientItem } from "@/features/omnidex/data/entry";
import type { FurnitureItem, FurnitureMaterialUse, FurnitureSet } from "./model";
import { formatFurnitureSize } from "./size";

export type FurnitureList = {
  typeIcons?: NamedImages;
  publicTypeIds?: readonly number[];
  sets: FurnitureSet[];
  items: Omit<FurnitureItem, "inspoCards">[];
};

export type FurnitureData = Omit<FurnitureList, "items"> & { items: FurnitureItem[] };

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
    typeIcons: optionImages(icons.furnitureTypes.byId),
    items: listed
      .filter((item) => item.kind === "furniture")
      .map((item) => ({
        ...base(item),
        classificationTags: projectTagFacet(tagIndex, item.tagIds, "家具"),
        furnitureType: item.furnitureType,
        size: item.size && formatFurnitureSize(item.size),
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
  return readWebsiteView<FurnitureList>("furniture/index");
}

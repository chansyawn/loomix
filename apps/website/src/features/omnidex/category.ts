import { m } from "@/paraglide/messages.js";
import type { CollectionMemberKind, ItemKind } from "@loomix/schema/catalog";

export const categoryNames = {
  get furniture() {
    return m.nav_furniture();
  },
  get dressUp() {
    return m.nav_dress_up();
  },
  get neighborOutfit() {
    return m.search_outfit();
  },
  get creatures() {
    return m.nav_creatures();
  },
  get plants() {
    return m.nav_plants();
  },
  get dishes() {
    return m.nav_dishes();
  },
  get miscellaneous() {
    return m.nav_miscellaneous();
  },
} as const;
export type CatalogCategory = keyof typeof categoryNames;

const categoryByKind = {
  furniture: "furniture",
  inspoCard: "furniture",
  dressUp: "dressUp",
  appearance: "dressUp",
  appearanceUnlockCard: "dressUp",
  neighborOutfit: "neighborOutfit",
  creature: "creatures",
  plant: "plants",
  growthStage: "plants",
  cropPlant: "plants",
  flowerPlant: "plants",
  seed: "plants",
  dish: "dishes",
  cookingRecipeItem: "dishes",
  material: "miscellaneous",
  utilityItem: "miscellaneous",
  neighborHouseBlueprint: "miscellaneous",
  reference: "miscellaneous",
} as const satisfies Record<ItemKind, CatalogCategory>;

type CategorizedEntry = { kind: ItemKind } | { memberKind: CollectionMemberKind };

export function catalogCategory(entry: CategorizedEntry): CatalogCategory {
  return categoryByKind["kind" in entry ? entry.kind : entry.memberKind];
}

export function catalogDetailImageAspect(entry: CategorizedEntry) {
  const category = catalogCategory(entry);
  const furnitureSet = "memberKind" in entry && entry.memberKind === "furniture";
  return category === "dishes" || category === "creatures" || furnitureSet
    ? "aspect-2/1"
    : "aspect-square";
}

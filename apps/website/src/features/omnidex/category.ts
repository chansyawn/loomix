import { m } from "@/paraglide/messages.js";
import type { CollectionMemberKind, ItemKind } from "@loomix/schema/catalog";

export const categoryNames = {
  get furniture() {
    return m.nav_furniture();
  },
  get clothing() {
    return m.nav_clothing();
  },
  get neighborOutfit() {
    return m.neighbor_outfit();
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
export type OmnidexCategory = keyof typeof categoryNames;

const categoryByKind = {
  furniture: "furniture",
  inspoCard: "furniture",
  clothing: "clothing",
  appearance: "clothing",
  appearanceUnlockCard: "clothing",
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
} as const satisfies Record<ItemKind, OmnidexCategory>;

type CategorizedEntry = { kind: ItemKind } | { memberKind: CollectionMemberKind };

export function omnidexCategory(entry: CategorizedEntry): OmnidexCategory {
  return categoryByKind["kind" in entry ? entry.kind : entry.memberKind];
}

export function omnidexDetailImageAspect(entry: CategorizedEntry) {
  const category = omnidexCategory(entry);
  const furnitureSet = "memberKind" in entry && entry.memberKind === "furniture";
  return category === "dishes" || category === "creatures" || furnitureSet
    ? "aspect-2/1"
    : "aspect-square";
}

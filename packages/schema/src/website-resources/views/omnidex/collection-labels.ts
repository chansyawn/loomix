import type { CollectionMemberKind } from "@loomix/schema/catalog";

export const collectionLabels = {
  furniture: { name: "家具套组", group: "套组", unit: "件家具", anchor: "related-furniture" },
  dressUp: { name: "装扮套装", group: "套装", unit: "件单品", anchor: "related-dress-up" },
  creature: { name: "生物系列", group: "系列", unit: "种生物", anchor: "related-creatures" },
  plant: { name: "植物系列", group: "系列", unit: "种植物", anchor: "plant-members" },
  dish: { name: "菜肴系列", group: "系列", unit: "道菜肴", anchor: "related-dishes" },
} satisfies Record<CollectionMemberKind, object>;

import { m } from "@/paraglide/messages.js";
import type { CollectionMemberKind } from "@loomix/schema/catalog";

export const collectionLabels = {
  furniture: {
    get name() {
      return m.furniture_sets();
    },
    get group() {
      return m.furniture_set();
    },
    get groups() {
      return m.sets();
    },
    get unit() {
      return m.furniture_item_unit();
    },
    anchor: "related-furniture",
  },
  clothing: {
    get name() {
      return m.outfits();
    },
    get group() {
      return m.outfit();
    },
    get groups() {
      return m.outfits();
    },
    get unit() {
      return m.label_unit_clothing();
    },
    anchor: "related-clothing",
  },
  creature: {
    get name() {
      return m.creature_series();
    },
    get group() {
      return m.search_series();
    },
    get unit() {
      return m.label_unit_creatures();
    },
    anchor: "related-creatures",
  },
  plant: {
    get name() {
      return m.plant_series();
    },
    get group() {
      return m.search_series();
    },
    get unit() {
      return m.label_unit_plants();
    },
    anchor: "plant-members",
  },
  dish: {
    get name() {
      return m.dish_series();
    },
    get group() {
      return m.search_series();
    },
    get unit() {
      return m.label_unit_dishes();
    },
    anchor: "related-dishes",
  },
} satisfies Record<CollectionMemberKind, object>;

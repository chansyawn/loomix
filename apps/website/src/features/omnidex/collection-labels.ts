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
    anchor: "related-clothing",
  },
  creature: {
    get name() {
      return m.creature_series();
    },
    get group() {
      return m.search_series();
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
    anchor: "plant-members",
  },
  dish: {
    get name() {
      return m.dish_series();
    },
    get group() {
      return m.search_series();
    },
    anchor: "related-dishes",
  },
} satisfies Record<CollectionMemberKind, object>;

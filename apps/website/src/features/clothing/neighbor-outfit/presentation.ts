import { m } from "@/paraglide/messages.js";
import type { BodyType } from "@loomix/schema/catalog";

const bodyTypeNames = {
  get small() {
    return m.body_small();
  },
  get medium() {
    return m.body_medium();
  },
  get big() {
    return m.body_large();
  },
} as const;

export function formatNeighborOutfitBodyTypes(bodyTypes: readonly BodyType[]): string {
  return bodyTypes.map((type) => bodyTypeNames[type]).join(m.list_separator());
}

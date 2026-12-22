import { m } from "@/paraglide/messages.js";
import type { Rarity } from "@loomix/schema/catalog";
import { rarityNames } from "./rarity";

export const displayValues = (
  values: readonly (string | { label: string })[] | null,
): string | null =>
  values
    ?.map((value) => (typeof value === "string" ? value : value.label))
    .join(m.clause_separator()) || null;
export function cardSubtitle(...values: (string | null | undefined)[]) {
  return [...new Set(values.filter((value) => value?.trim()))].slice(0, 2).join(" · ");
}

export function collectionSubtitle({
  componentIds,
  rarity,
}: {
  componentIds: readonly number[] | null;
  rarity: Rarity | null;
}) {
  return [
    componentIds && m.collection_size({ count: componentIds.length }),
    rarity === null ? null : rarityNames[rarity](),
  ] as const;
}

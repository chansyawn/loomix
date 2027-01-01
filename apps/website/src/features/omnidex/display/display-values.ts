import { m } from "@/paraglide/messages.js";
import type { Rarity } from "@loomix/schema/catalog";
import { rarityNames } from "./rarity";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListSort } from "@/features/wiki-pages/list-page/sort";

export function missingSortField<Row>(
  rows: readonly Row[],
  columns: readonly Pick<ListColumn<Row>, "id" | "value">[],
  sort: ListSort,
) {
  if (!rows.length || sort === "original") return;
  const [id] = sort.split("-");
  const field = columns.find((column) => column.id === id);
  const read = field?.value;
  if (read && rows.every((row) => read(row) == null)) return field.id;
}

export const displayValues = (
  values: readonly (string | { label: string })[] | null,
): string | null =>
  values
    ?.map((value) => (typeof value === "string" ? value : value.label))
    .join(m.clause_separator()) || null;

export type CardSubtitle = string | { primary: string; prefix?: string; suffix?: string };

export function cardSubtitle(
  values: readonly (string | null | undefined)[],
  priority: "first" | "second" = "first",
): CardSubtitle | undefined {
  const [first, second] = new Set(values.map((value) => value?.trim()).filter(Boolean));
  if (!first || !second) return first;
  return priority === "second"
    ? { primary: second, prefix: first }
    : { primary: first, suffix: second };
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

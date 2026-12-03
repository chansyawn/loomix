import type { CreaturesData } from "./data.ts";
import type { IngredientUsage } from "../ingredients/model.ts";
import { indexMembership } from "../data/membership.ts";
type View = "items" | "series";

export function creaturesDetail(
  data: CreaturesData,
  view: View,
  id: number,
  cooking: IngredientUsage | null = null,
) {
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw new Error(`Missing detail record ${id}`);
    return {
      kind: "item" as const,
      record: item,
      cooking,
      series: indexMembership(data.series, (group) => group.creatureIds).get(id) ?? [],
    };
  }
  const series = data.series.find((row) => row.id === id);
  if (!series) throw new Error(`Missing detail record ${id}`);
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "series" as const,
    record: series,
    items: series.creatureIds === null ? null : series.creatureIds.map((id) => items.get(id)!),
  };
}

export type CreaturesDetail = ReturnType<typeof creaturesDetail>;

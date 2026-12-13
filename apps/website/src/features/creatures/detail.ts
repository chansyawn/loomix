import { notFound } from "@tanstack/react-router";
import { entrySummary } from "@/features/omnidex/data/entry";
import type { CreaturesData } from "./data";
import type { View } from "./search";

export function creaturesDetail(data: CreaturesData, view: View, id: number) {
  if (view === "items") {
    const item = data.items.find((row) => row.id === id);
    if (!item) throw notFound();
    return {
      kind: "item" as const,
      record: item,
    };
  }
  const series = data.series.find((row) => row.id === id);
  if (!series) throw notFound();
  const items = new Map(data.items.map((item) => [item.id, item]));
  return {
    kind: "series" as const,
    record: series,
    items:
      series.creatureIds === null
        ? null
        : series.creatureIds.map((id) => entrySummary(items.get(id)!)),
  };
}

export type CreaturesDetail = ReturnType<typeof creaturesDetail>;

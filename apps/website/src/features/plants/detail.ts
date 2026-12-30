import { notFound } from "@tanstack/react-router";
import { entrySummary } from "@/features/omnidex/data/entry";
import type { PlantsData } from "./data";
import { plantGrowth, seedGrowth } from "./growth";
import { plantSeedHarvestCount, seedHarvestIds, sourceTreesForItem } from "./model";
import type { View } from "./search";

export function plantsDetail(data: PlantsData, view: View, id: number) {
  if (view === "stocks") {
    const record = data.stocks.find((stock) => stock.id === id);
    if (!record) throw notFound();
    const growth = plantGrowth(data, id, [record]);
    if (record.stockCategory === "growthStage")
      return { kind: "growthStage" as const, record, ...growth };
    return { kind: "harvestablePlant" as const, record, ...growth };
  }
  const itemsById = new Map(data.items.map((item) => [item.id, item]));
  if (view === "items") {
    const record = itemsById.get(id);
    if (!record) throw notFound();
    const stocks = data.stocks.filter((stock) => "harvest" in stock && stock.harvest.id === id);
    const firstLoad = stocks[0]?.areaLoad ?? null;
    const { harvestCounts } = record.summary;
    return {
      kind: "item" as const,
      record: { ...entrySummary(record), summary: { harvestCounts } },
      fruit: record.fruitItemId === null ? undefined : data.itemRefs.get(record.fruitItemId),
      ...plantGrowth(data, id, stocks),
      stocks: stocks.map(entrySummary),
      sourceStockLoad: stocks.every((stock) => stock.areaLoad === firstLoad) ? firstLoad : null,
      sourceTrees: sourceTreesForItem(data, id),
      breeding: data.breeding.filter((group) => group.members.some((member) => member.id === id)),
    };
  }
  if (view === "seeds") {
    const record = data.seeds.find((seed) => seed.id === id);
    if (!record) throw notFound();
    const harvestIds = seedHarvestIds(record, data.stocks);
    const grownIds = new Set(
      record.growth.stages
        .filter((stage) => stage.stageItemId === stage.relatedPlantId)
        .map((stage) => stage.stageItemId),
    );
    const resolve = (ids: Iterable<number>) =>
      Array.from(ids)
        .flatMap((plantId) => itemsById.get(plantId) ?? [])
        .map(entrySummary);
    return {
      kind: "seed" as const,
      record: entrySummary(record),
      growth: [seedGrowth(record, data.stocks)],
      cultivation: data.cultivation.get(id) ?? null,
      harvestCount: plantSeedHarvestCount(record),
      harvests: resolve(harvestIds),
      grownPlants: resolve(grownIds),
      relatedPlants: resolve(
        record.plantIds.filter((id) => !harvestIds.has(id) && !grownIds.has(id)),
      ),
    };
  }
  const record = data.series.find((series) => series.id === id);
  if (!record) throw notFound();
  return {
    kind: "series" as const,
    record,
    items:
      record.plantIds?.flatMap((plantId) => itemsById.get(plantId) ?? []).map(entrySummary) ?? null,
    breeding: data.breeding.filter((group) => group.id === id),
  };
}

export type PlantsDetail = ReturnType<typeof plantsDetail>;

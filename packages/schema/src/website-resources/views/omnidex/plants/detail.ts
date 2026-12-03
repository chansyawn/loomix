import type { PlantsData } from "./data.ts";
import { ingredientUsage } from "../ingredients/model.ts";
import type { IngredientsData } from "../ingredients/model.ts";
import { flowerHybridizationSeries } from "./flower-hybridization-series.ts";
import { plantMatureForms } from "./growth.ts";
import { sourceTreesForItem, type PlantStock } from "./model.ts";
type View = "items" | "series" | "seeds" | "harvestablePlants";

export function plantsDetail(
  data: PlantsData,
  view: View,
  id: number,
  ingredients: IngredientsData | null = null,
) {
  if (view === "harvestablePlants") {
    const record = data.stocks.find((stock) => stock.id === id);
    if (!record) throw new Error(`Missing detail record ${id}`);
    const seeds = data.stageSeedsById.get(id) ?? [];
    if (record.stockCategory === "生长阶段") return { kind: "growthStage" as const, record, seeds };
    return { kind: "harvestablePlant" as const, record, seeds };
  }
  const itemsById = new Map(data.items.map((item) => [item.id, item]));
  if (view === "items") {
    const record = itemsById.get(id);
    if (!record) throw new Error(`Missing detail record ${id}`);
    const seeds = data.seeds.filter((seed) => seed.plantIds.includes(id));
    const stageSeeds = data.stageSeedsById.get(id) ?? [];
    const stageSeedIds = new Set(stageSeeds.map((seed) => seed.id));
    const stocks = data.stocks.filter(
      (stock): stock is Extract<PlantStock, { harvest: unknown }> =>
        "harvest" in stock && stock.harvest.id === id,
    );
    return {
      kind: "item" as const,
      record,
      matureForms: plantMatureForms(seeds, id, stocks),
      seeds: [
        ...stageSeeds,
        ...seeds
          .filter((seed) => !stageSeedIds.has(seed.id))
          .map(({ id, name, image }) => ({ id, name, image })),
      ],
      stocks,
      cooking: ingredients ? ingredientUsage(ingredients, id) : null,
      sourceTrees: sourceTreesForItem(data, id),
      hybridization:
        record.category === "花"
          ? data.series
              .filter((series) => series.plantIds?.includes(id))
              .sort((left, right) => left.id - right.id)
              .flatMap((series) => flowerHybridizationSeries(series, itemsById))
          : [],
    };
  }
  if (view === "seeds") {
    const record = data.seeds.find((seed) => seed.id === id);
    if (!record) throw new Error(`Missing detail record ${id}`);
    return {
      kind: "seed" as const,
      record,
      items: record.plantIds.flatMap((plantId) => itemsById.get(plantId) ?? []),
    };
  }
  const record = data.series.find((series) => series.id === id);
  if (!record) throw new Error(`Missing detail record ${id}`);
  return {
    kind: "series" as const,
    record,
    items: record.plantIds?.flatMap((plantId) => itemsById.get(plantId) ?? []) ?? null,
    hybridization: flowerHybridizationSeries(record, itemsById),
  };
}

export type PlantsDetail = ReturnType<typeof plantsDetail>;

import { notFound } from "@tanstack/react-router";
import type { PlantsData } from "./data";
import { ingredientUsage } from "@/features/dishes/ingredients/model";
import type { IngredientsData } from "@/features/dishes/ingredients/model";
import { flowerBreedingSeries } from "./flower-breeding-series";
import { plantMatureForms } from "./growth";
import { sourceTreesForItem } from "./model";
import type { View } from "./search";

export function parsePlantId(value: string): number {
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) throw notFound();
  return id;
}

export function plantsDetail(
  data: PlantsData,
  view: View,
  id: number,
  ingredients: IngredientsData | null = null,
) {
  if (view === "stocks") {
    const record = data.stocks.find((stock) => stock.id === id);
    if (!record) throw notFound();
    const seeds = data.stageSeedsById.get(id) ?? [];
    if (record.stockCategory === "growthStage")
      return { kind: "growthStage" as const, record, seeds };
    return { kind: "harvestablePlant" as const, record, seeds };
  }
  const itemsById = new Map(data.items.map((item) => [item.id, item]));
  if (view === "items") {
    const record = itemsById.get(id);
    if (!record) throw notFound();
    const seeds = data.seeds.filter((seed) => seed.plantIds.includes(id));
    const stageSeeds = data.stageSeedsById.get(id) ?? [];
    const stageSeedIds = new Set(stageSeeds.map((seed) => seed.id));
    const stocks = data.stocks.filter((stock) => "harvest" in stock && stock.harvest.id === id);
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
      breeding:
        record.plantType === "flower"
          ? data.series
              .filter((series) => series.plantIds?.includes(id))
              .sort((left, right) => left.id - right.id)
              .flatMap((series) => flowerBreedingSeries(series, itemsById))
          : [],
    };
  }
  if (view === "seeds") {
    const record = data.seeds.find((seed) => seed.id === id);
    if (!record) throw notFound();
    const stages = new Set(record.growth.stages.map((stage) => stage.stageItemId));
    const harvestIds = new Set(
      data.stocks.flatMap((stock) =>
        stages.has(stock.id) && "harvest" in stock ? [stock.harvest.id] : [],
      ),
    );
    const grownIds = new Set(
      record.growth.stages
        .filter((stage) => stage.stageItemId === stage.relatedPlantId)
        .map((stage) => stage.stageItemId),
    );
    const resolve = (ids: Iterable<number>) =>
      Array.from(ids).flatMap((plantId) => itemsById.get(plantId) ?? []);
    return {
      kind: "seed" as const,
      record,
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
    items: record.plantIds?.flatMap((plantId) => itemsById.get(plantId) ?? []) ?? null,
    breeding: flowerBreedingSeries(record, itemsById),
  };
}

export type PlantsDetail = ReturnType<typeof plantsDetail>;

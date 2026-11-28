import { notFound } from "@tanstack/react-router";
import type { PlantsData } from "./data";
import { loadOmnidexView } from "../omnidex-loader";
import { buildIngredientsData, ingredientUsage } from "../ingredients/model";
import type { IngredientsData } from "../ingredients/model";
import { plantDetailNavigation } from "./detail-navigation-model";
import { plantMatureForms } from "./growth";
import { sourceTreesForItem } from "./model";
import type { View } from "./search";
import type { FlowerHybridizationSeries, PlantItem, PlantSeries } from "./model";
import type { CatalogEntrySummary } from "../omnidex-view";

function flowerHybridizationSeries(
  series: PlantSeries,
  itemsById: ReadonlyMap<number, PlantItem>,
): FlowerHybridizationSeries[] {
  if (!series.flowerHybridization) return [];
  const members = [...new Set(series.plantIds)].flatMap((id) => {
    const item = itemsById.get(id);
    return item?.category === "花" ? [{ id, name: item.name, image: item.image }] : [];
  });
  const memberIds = new Set(members.map(({ id }) => id));
  const recipes = series.flowerHybridization.filter(
    ({ parentItemIds, productItemId }) =>
      memberIds.has(productItemId) && parentItemIds.every((id) => memberIds.has(id)),
  );
  return recipes.length ? [{ id: series.id, name: series.name, members, recipes }] : [];
}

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
  if (view === "harvestablePlants") {
    const record = data.harvestablePlants.find((stock) => stock.id === id);
    if (!record) throw notFound();
    const seeds = data.stageSeedsById.get(id) ?? [];
    return { kind: "harvestablePlant" as const, record, seeds };
  }
  const itemsById = new Map(data.items.map((item) => [item.id, item]));
  const navigation = plantDetailNavigation(data, id);
  if (view === "items") {
    const record = itemsById.get(id);
    if (!record) throw notFound();
    const seeds = data.seeds.filter((seed) => seed.plantIds.includes(id));
    const stageSeeds = data.stageSeedsById.get(id) ?? [];
    const stageSeedIds = new Set(stageSeeds.map((seed) => seed.id));
    const stocks = data.harvestablePlants.filter((stock) => stock.harvest.id === id);
    return {
      kind: "item" as const,
      record,
      navigation,
      matureForms: plantMatureForms(seeds, id, stocks),
      seeds: [
        ...stageSeeds,
        ...seeds
          .filter((seed) => !stageSeedIds.has(seed.id))
          .map(({ id, name, image }) => ({ id, name, image, note: null })),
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
    if (!record) throw notFound();
    return {
      kind: "seed" as const,
      record,
      navigation,
      items: record.plantIds.flatMap((plantId) => itemsById.get(plantId) ?? []),
    };
  }
  const record = data.series.find((series) => series.id === id);
  if (!record) throw notFound();
  return {
    kind: "series" as const,
    record,
    navigation,
    items: record.plantIds?.flatMap((plantId) => itemsById.get(plantId) ?? []) ?? null,
    hybridization: flowerHybridizationSeries(record, itemsById),
  };
}

export function growthStageDetail(data: PlantsData, record: CatalogEntrySummary) {
  return { kind: "growthStage" as const, record, seeds: data.stageSeedsById.get(record.id) ?? [] };
}

export type PlantsDetail = ReturnType<typeof plantsDetail | typeof growthStageDetail>;

export async function loadPlantsDetail(view: View, value: string): Promise<PlantsDetail> {
  const id = parsePlantId(value);
  const collection = await loadOmnidexView();
  return plantsDetail(
    collection.plants,
    view,
    id,
    view === "items" ? buildIngredientsData(collection) : null,
  );
}

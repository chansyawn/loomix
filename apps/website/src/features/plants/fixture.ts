import type { PlantItem, PlantSeed, PlantSeries, PlantSummary, PlantsData } from "./model";
import { indexPlantSeeds } from "./growth";

export function plantSummaryFixture(fields: Partial<PlantSummary> = {}): PlantSummary {
  return {
    categories: [],
    galaxies: [],
    flowerColors: [],
    harvestCounts: [],
    seeds: [],
    drops: { groups: [] },
    ...fields,
  };
}

export function plantItemFixture(fields: Partial<PlantItem> = {}): PlantItem {
  return {
    id: 1,
    name: "植物",
    image: null,
    description: null,
    rarity: null,
    classificationTags: [],
    group: null,
    originGalaxy: null,
    harvestCount: null,
    flowerColors: null,
    treeDrops: null,
    ...fields,
    summary:
      fields.summary ??
      plantSummaryFixture({
        categories: fields.classificationTags?.map(({ label }) => label) ?? [],
        galaxies: fields.originGalaxy ?? [],
        flowerColors: fields.flowerColors ?? [],
        harvestCounts:
          fields.harvestCount === null || fields.harvestCount === undefined
            ? []
            : [fields.harvestCount],
      }),
  };
}

export function plantSeriesFixture(fields: Partial<PlantSeries> = {}): PlantSeries {
  return {
    id: 100,
    name: "系列",
    image: null,
    description: null,
    rarity: null,
    seriesName: null,
    plantIds: null,
    flowerBreeding: null,
    summary: plantSummaryFixture(),
    ...fields,
  };
}

export function plantSeedFixture(fields: Partial<PlantSeed> = {}): PlantSeed {
  const id = fields.id ?? 10;
  const plantIds = fields.plantIds ?? [1];
  return {
    id,
    name: "种子",
    image: null,
    description: null,
    rarity: null,
    plantIds,
    areaLoad: null,
    acquisitionHints: null,
    growth: {
      kind: "staged",
      stages: plantIds.map((relatedPlantId) => ({
        stageItemId: relatedPlantId + 1000,
        rarity: null,
        name: "植株",
        image: null,
        relatedPlantId,
      })),
    },
    ...fields,
  };
}

export function plantsDataFixture(
  fields: Pick<PlantsData, "items" | "series"> & Partial<Pick<PlantsData, "seeds">>,
): PlantsData {
  return {
    ...fields,
    stocks: [],
    breeding: [],
    cultivation: new Map(),
    seedsByPlantId: indexPlantSeeds(fields.seeds ?? []),
    flowerStagesById: new Map(),
    seeds: fields.seeds ?? [],
    itemRefs: new Map(
      fields.items.map((item) => [
        item.id,
        {
          id: item.id,
          name: item.name,
          image: item.image,
          description: item.description,
          rarity: item.rarity,
          omnidexCategory: "plants" as const,
        },
      ]),
    ),
    sourceTreesByItemId: new Map(),
  };
}

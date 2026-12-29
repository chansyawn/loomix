import { directOptions, uniqueChoices, projectTagFacet } from "@/features/omnidex/data/tag-facets";
import { growthPlantIds, createRecordTagResolver } from "@loomix/schema/catalog";
import type { Catalog, ItemOf } from "@loomix/schema/catalog";
import type { WebsiteTagIndex } from "@/features/omnidex/data/website-tags";
import { createImageResolver } from "@loomix/schema/assets";
import type { ImageIndex } from "@loomix/schema/assets";
import { entrySummary, type IngredientItem } from "@/features/omnidex/data/entry";
import { flowerBreedingSeries } from "./flower-breeding-series";
import { indexCultivation } from "@loomix/game/cultivation";
import { indexPlantSeeds, isNormalMatureForm } from "./growth";
import type {
  FlowerBreedingImages,
  PlantItem,
  PlantSeed,
  PlantStock,
  PlantSummary,
  PlantsData,
} from "./model";

const unique = <T>(values: T[]): T[] => [...new Set(values)];

function indexFlowerStages(catalog: Catalog, itemRefs: ReadonlyMap<number, IngredientItem>) {
  const imagesByFlowerId = new Map<number, FlowerBreedingImages>();
  const summary = (id: number) => {
    const item = itemRefs.get(id);
    if (!item) throw new Error(`Missing flower item ${id}`);
    return entrySummary(item);
  };
  const entries = catalog.items.flatMap((stock) => {
    if (stock.kind !== "flowerPlant") return [];
    const bud = summary(stock.budItemId);
    const group = {
      stages: [summary(stock.seedlingItemId), bud],
      stock: summary(stock.id),
      flower: summary(stock.harvestItemId),
    };
    imagesByFlowerId.set(stock.harvestItemId, {
      stockImage: group.stock.image,
      budImage: bud.image,
    });
    return [stock.id, stock.seedlingItemId, stock.budItemId].map((id) => [id, group] as const);
  });
  return { flowerStagesById: new Map(entries), imagesByFlowerId };
}

export function plantSeriesImage(name: string, members: PlantItem[]): string | null {
  const normalIds = new Set(
    members.flatMap((member) =>
      member.summary.seeds.flatMap(({ growth }) =>
        growth.kind === "crop"
          ? growth.matureStages
              .filter(isNormalMatureForm)
              .flatMap(
                (mature) =>
                  growth.stages.find((stage) => stage.stageItemId === mature.stageId)
                    ?.relatedPlantId ?? [],
              )
          : [],
      ),
    ),
  );
  return (
    members.find((member) => normalIds.has(member.id) && member.image)?.image ??
    members.find((member) => member.name === name && member.image)?.image ??
    members.find((member) => member.image)?.image ??
    null
  );
}

export function buildPlantsData(
  catalog: Catalog,
  imageIndex: ImageIndex,
  itemRefs: ReadonlyMap<number, IngredientItem>,
  tagIndex: WebsiteTagIndex,
): PlantsData {
  const image = createImageResolver(imageIndex);
  const tagsFor = createRecordTagResolver(tagIndex);
  // 有完整采集组时，砍伐产物和反向来源都由采集组提供。果实仍使用植物配置。
  const fellingTrees = new Set(
    catalog.gathering.flatMap((group) => (group.activity === "felling" ? [group.itemId] : [])),
  );
  const seeds: PlantSeed[] = catalog.items
    .filter((item): item is ItemOf<"seed"> => item.kind === "seed")
    .map(({ kind: _kind, tagIds: _tagIds, growth, ...seed }) => ({
      ...seed,
      image: image(seed.image),
      plantIds: growthPlantIds(growth),
      growth: {
        ...growth,
        stages: growth.stages.map((stage) => {
          const record = itemRefs.get(stage.stageItemId);
          if (!record)
            throw new Error(`Missing growth stage ${stage.stageItemId} for seed ${seed.id}`);
          return { ...stage, name: record.name, image: record.image, rarity: record.rarity };
        }),
      },
    }));
  const seedsByPlantId = indexPlantSeeds(seeds);
  const records = new Map(
    catalog.items
      .filter((item): item is ItemOf<"plant"> => item.kind === "plant")
      .map((item) => [item.id, item]),
  );
  const summarize = (items: Omit<PlantItem, "summary">[]): PlantSummary => {
    const ids = new Set(items.map((item) => item.id));
    const relatedSeeds = [
      ...new Map(
        [...ids].flatMap((id) => seedsByPlantId.get(id) ?? []).map((seed) => [seed.id, seed]),
      ).values(),
    ];
    return {
      categories: unique(
        items.flatMap((item) => item.classificationTags.map(({ label }) => label)),
      ),
      galaxies: uniqueChoices(items.flatMap((item) => item.originGalaxy ?? [])),
      flowerColors: uniqueChoices(items.flatMap((item) => item.flowerColors ?? [])),
      harvestCounts: unique(
        relatedSeeds.flatMap(({ growth }) =>
          growth.kind === "crop" && growth.harvestCount !== null ? [growth.harvestCount] : [],
        ),
      ),
      seeds: relatedSeeds,
      drops: {
        groups: items.flatMap((item) =>
          item.treeDrops?.length
            ? [
                {
                  treeId: item.id,
                  treeName: item.name,
                  entries: item.treeDrops.map((drop) => ({
                    ...drop,
                    item: itemRefs.get(drop.itemId) ?? null,
                  })),
                },
              ]
            : [],
        ),
      },
    };
  };
  const items: PlantItem[] = [...records.values()].map((record) => {
    const related = seedsByPlantId.get(record.id) ?? [];
    const harvestCounts = unique(
      related.flatMap((seed) =>
        seed.growth.kind === "crop" && seed.growth.harvestCount !== null
          ? [seed.growth.harvestCount]
          : [],
      ),
    );
    const origins = directOptions(
      tagIndex,
      tagsFor(record, "origins").map((tag) => tag.id),
    );
    const item: Omit<PlantItem, "summary"> = {
      id: record.id,
      name: record.name,
      image: image(record.image),
      description: record.description,
      rarity: record.rarity,
      classificationTags: projectTagFacet(tagIndex, record.tagIds, "植物"),
      plantType: record.plantType,
      areaLoad: record.areaLoad,
      originGalaxy: origins.length ? origins : null,
      harvestCount: harvestCounts.length === 1 ? harvestCounts[0] : null,
      group: record.omnidexTab
        ? { value: String(record.omnidexTab.id), label: record.omnidexTab.label }
        : null,
      flowerColors: record.flowerColorTagIds
        ? directOptions(tagIndex, record.flowerColorTagIds)
        : null,
      treeDrops:
        record.drops?.filter(
          ({ itemId, source }) =>
            itemRefs.has(itemId) && (source !== "felling" || !fellingTrees.has(record.id)),
        ) ?? null,
    };
    return { ...item, summary: summarize([item]) };
  });
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const stocks = catalog.items
    .filter(
      (item) =>
        item.kind === "cropPlant" || item.kind === "flowerPlant" || item.kind === "growthStage",
    )
    .map((stock): PlantStock => {
      const record = {
        id: stock.id,
        areaLoad: stock.areaLoad,
        name: stock.name,
        description: stock.description,
        image: image(stock.image),
        rarity: stock.rarity,
      };
      if (stock.kind === "growthStage") return { ...record, stockCategory: "growthStage" };
      const harvest = itemsById.get(stock.harvestItemId);
      if (!harvest) throw new Error(`Missing harvest ${stock.harvestItemId} for ${stock.id}`);
      return { ...record, stockCategory: stock.kind, harvest: entrySummary(harvest) };
    });
  const series = catalog.collections
    .filter((group) => group.memberKind === "plant")
    .map((group) => {
      const members = group.memberIds?.flatMap((id) => itemsById.get(id) ?? []) ?? [];
      return {
        id: group.id,
        name: group.name,
        image: image(group.image) ?? plantSeriesImage(group.name, members),
        description: group.description,
        rarity: group.rarity,
        seriesName: group.name,
        plantIds: group.memberIds,
        flowerBreeding: group.flowerBreeding,
        summary: summarize(members),
      };
    });
  const sourceTreesByItemId = new Map<number, PlantItem[]>();
  for (const tree of items)
    for (const id of unique(tree.treeDrops?.map((drop) => drop.itemId) ?? []))
      sourceTreesByItemId.set(id, [...(sourceTreesByItemId.get(id) ?? []), tree]);
  const { flowerStagesById, imagesByFlowerId } = indexFlowerStages(catalog, itemRefs);
  return {
    items,
    series,
    seeds,
    stocks,
    itemRefs,
    sourceTreesByItemId,
    seedsByPlantId,
    cultivation: indexCultivation(seeds, records, tagIndex),
    flowerStagesById,
    breeding: series
      .flatMap((group) => flowerBreedingSeries(group, itemsById, imagesByFlowerId))
      .sort((left, right) => left.id - right.id),
  };
}

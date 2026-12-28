import { m } from "@/paraglide/messages.js";
import type { PlantCultivation } from "@loomix/schema/website-resources";
import type { Choice } from "@/features/omnidex/filters/filter-types";
import type { Collection, FlowerBreedingRecipe, Growth, ItemOf } from "@loomix/schema/catalog";
import type {
  EntrySummary,
  OmnidexEntrySummary,
  IngredientItem,
} from "@/features/omnidex/data/entry";

type ResolvedGrowth<G extends Growth = Growth> = G extends Growth
  ? Omit<G, "stages"> & {
      stages: (G["stages"][number] & Pick<OmnidexEntrySummary, "name" | "image" | "rarity">)[];
    }
  : never;
export type PlantGrowth = ResolvedGrowth;
export type PlantSeed = Omit<ItemOf<"seed">, "image" | "kind" | "tagIds" | "growth"> & {
  image: string | null;
  plantIds: number[];
  growth: PlantGrowth;
};
type PlantRecord = ItemOf<"plant">;
export type PlantDrop = NonNullable<PlantRecord["drops"]>[number] & {
  item: IngredientItem | null;
};
export interface PlantDrops {
  groups: {
    treeId: number;
    treeName: string;
    entries: PlantDrop[];
  }[];
}
export interface PlantSummary {
  categories: string[];
  galaxies: Choice[];
  flowerColors: Choice[];
  harvestCounts: number[];
  seeds: PlantSeed[];
  drops: PlantDrops;
}
export type PlantItem = OmnidexEntrySummary & {
  areaLoad?: PlantRecord["areaLoad"];
  classificationTags: { value: string; label: string }[];
  plantType?: PlantRecord["plantType"];
  originGalaxy: Choice[] | null;
  harvestCount: number | null;
  flowerColors: Choice[] | null;
  group: Choice | null;
  treeDrops: PlantRecord["drops"];
  summary: PlantSummary;
};
export type PlantStock = OmnidexEntrySummary & { areaLoad: number | null } & (
    | { stockCategory: "cropPlant" | "flowerPlant"; harvest: EntrySummary }
    | { stockCategory: "growthStage" }
  );
export type PlantSeries = OmnidexEntrySummary & {
  seriesName: string | null;
  plantIds: number[] | null;
  flowerBreeding: Collection["flowerBreeding"];
  summary: PlantSummary;
};
export type FlowerBreedingImages = {
  stockImage: string | null;
  budImage: string | null;
};
export type FlowerBreedingSeries = {
  id: number;
  name: string;
  members: (Pick<PlantItem, "id" | "name" | "image" | "rarity"> & Partial<FlowerBreedingImages>)[];
  recipes: FlowerBreedingRecipe[];
};
export interface PlantsData {
  cultivation: ReadonlyMap<number, PlantCultivation | null>;
  breeding: FlowerBreedingSeries[];
  seedsByPlantId: ReadonlyMap<number, PlantSeed[]>;
  flowerStagesById: ReadonlyMap<
    number,
    {
      stages: EntrySummary[];
      stock: EntrySummary;
      flower: EntrySummary;
    }
  >;
  stocks: PlantStock[];
  items: PlantItem[];
  series: PlantSeries[];
  seeds: PlantSeed[];
  itemRefs: ReadonlyMap<number, IngredientItem>;
  sourceTreesByItemId: ReadonlyMap<number, PlantItem[]>;
}

export function seedHarvestIds(seed: PlantSeed, stocks: readonly PlantStock[]) {
  const stages = new Set(seed.growth.stages.map((stage) => stage.stageItemId));
  return new Set(
    stocks.flatMap((stock) =>
      stages.has(stock.id) && "harvest" in stock ? [stock.harvest.id] : [],
    ),
  );
}

export function plantSeedHarvestCount(seed: PlantSeed) {
  return seed.growth.kind === "crop" ? seed.growth.harvestCount : null;
}

export function seedSeries<Group extends { plantIds: readonly number[] | null }>(
  productIds: readonly number[],
  groups: readonly Group[],
): Group[] {
  const plantIds = new Set(productIds);
  return groups.filter((group) => group.plantIds?.some((id) => plantIds.has(id)));
}

export function sourceTreesForItem(data: PlantsData, itemId: number) {
  return (data.sourceTreesByItemId.get(itemId) ?? []).flatMap((tree) => {
    const item = data.itemRefs.get(tree.id);
    if (!item) return [];
    const sources = new Set(
      tree.treeDrops?.filter((drop) => drop.itemId === itemId).map((drop) => drop.source),
    );
    let note: string | undefined;
    if (sources.has("fruit")) note = sources.has("felling") ? m.tree_products() : m.fruit_yields();
    const { id, name, image, rarity, browsable, card, omnidexCategory } = item;
    return [{ id, name, image, rarity, browsable, card, omnidexCategory, note }];
  });
}

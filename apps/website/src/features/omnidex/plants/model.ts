import type { Collection, FlowerHybridizationRecipe, Growth, ItemOf } from "@loomix/schema/catalog";
import type { CatalogEntrySummary, IngredientItem } from "../data/entry";
import type { InspoCardFaceData } from "../data/inspo-card";

type ResolvedGrowth<G extends Growth = Growth> = G extends Growth
  ? Omit<G, "stages"> & {
      stages: (G["stages"][number] & Pick<CatalogEntrySummary, "name" | "image">)[];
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
  inspoCard: { face: InspoCardFaceData; product: Pick<IngredientItem, "id" | "name"> } | null;
};
export interface PlantDrops {
  groups: {
    treeId: number;
    treeName: string;
    entries: PlantDrop[];
  }[];
}
export interface PlantGrowthGroup {
  id: number;
  name: string;
  growth: PlantGrowth;
}
export interface PlantSummary {
  categories: string[];
  galaxies: string[];
  flowerColors: string[];
  harvestCounts: number[];
  seeds: PlantSeed[];
  growths: PlantGrowthGroup[];
  drops: PlantDrops;
}
export type PlantItem = CatalogEntrySummary & {
  category: string | null;
  originGalaxy: string[] | null;
  harvestCount: number | null;
  flowerColors: PlantRecord["flowerColors"];
  treeDrops: PlantRecord["drops"];
  summary: PlantSummary;
};
export type PlantStock = CatalogEntrySummary &
  ({ stockCategory: "作物株" | "花株"; harvest: PlantItem } | { stockCategory: "生长阶段" });
export type PlantSeries = CatalogEntrySummary & {
  seriesName: string | null;
  plantIds: number[] | null;
  flowerHybridization: Collection["flowerHybridization"];
  summary: PlantSummary;
};
export type FlowerHybridizationSeries = {
  id: number;
  name: string;
  members: Pick<PlantItem, "id" | "name" | "image">[];
  recipes: FlowerHybridizationRecipe[];
};
export interface PlantsData {
  categoryIcons?: import("../data/concept-images").NamedImages;
  stageSeedsById: ReadonlyMap<number, StageSeed[]>;
  stocks: PlantStock[];
  items: PlantItem[];
  series: PlantSeries[];
  seeds: PlantSeed[];
  itemRefs: ReadonlyMap<number, IngredientItem>;
  sourceTreesByItemId: ReadonlyMap<number, PlantItem[]>;
}

export type StageSeed = Pick<PlantSeed, "id" | "name" | "image">;

export function plantHarvestCounts(row: PlantItem | PlantSeries | PlantSeed | PlantStock) {
  if ("summary" in row) return row.summary.harvestCounts;
  if ("growth" in row && row.growth.kind === "crop" && row.growth.harvestCount != null)
    return [row.growth.harvestCount];
  return [];
}

export function seedSeries(seed: PlantSeed, groups: PlantSeries[]): PlantSeries[] {
  const plantIds = new Set(seed.plantIds);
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
    if (sources.has("fruit")) note = sources.has("felling") ? "果实产物、砍树掉落" : "果实产物";
    return [{ ...item, note }];
  });
}

import { growthPlantIds, type ListedItem } from "@loomix/schema/catalog";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { PlantItem, PlantsData } from "./model";

export function createPlantNavigation(data: PlantsData) {
  const plants = new Map(data.items.map((plant) => [plant.id, plant]));
  const stocksByHarvest = indexMembership(data.stocks, (stock) =>
    "harvest" in stock ? [stock.harvest.id] : [],
  );

  function fruits(tree: PlantItem | undefined) {
    return (tree?.treeDrops ?? []).flatMap((drop) => {
      if (drop.source !== "fruit") return [];
      const item = data.itemRefs.get(drop.itemId);
      return item &&
        item.browsable !== false &&
        (plants.has(item.id) || item.omnidexCategory === "miscellaneous")
        ? [item.id]
        : [];
    });
  }

  return (record: ListedItem): number[] => {
    const stageSeeds = data.stageSeedsById.get(record.id) ?? [];
    switch (record.kind) {
      case "seed": {
        const ids = growthPlantIds(record.growth);
        return [...ids, ...ids.flatMap((id) => fruits(plants.get(id)))];
      }
      case "cropPlant":
      case "flowerPlant":
        return [record.harvestItemId, ...stageSeeds.map((seed) => seed.id)];
      case "growthStage":
        return stageSeeds.map((seed) => seed.id);
      case "plant":
      case "material": {
        const plant = plants.get(record.id);
        const ids = [
          ...(plant?.summary.seeds ?? []).map((seed) => seed.id),
          ...stageSeeds.map((seed) => seed.id),
          ...(stocksByHarvest.get(record.id) ?? []).map((stock) => stock.id),
          ...fruits(plant),
        ];
        for (const tree of data.sourceTreesByItemId.get(record.id) ?? []) {
          const harvest = fruits(tree);
          if (harvest.includes(record.id))
            ids.push(tree.id, ...tree.summary.seeds.map((seed) => seed.id), ...harvest);
        }
        return ids;
      }
      default:
        return [];
    }
  };
}

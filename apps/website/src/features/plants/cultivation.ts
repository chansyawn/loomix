import type { Growth, ItemOf } from "@loomix/schema/catalog";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { PlantCultivation } from "@loomix/schema/website-resources";

type Plant = Pick<ItemOf<"plant">, "plantType" | "tagIds" | "drops">;

function cropForm(tag: string | null, plant: Plant, tags: GameplayTagIndex): PlantCultivation {
  if (tag === "CROP_TAG_GIANT") return "largeCrop";
  if (tag === "CROP_TAG_ALIEN") return "unusualCrop";
  if (tag !== "CROP_TAG_KING") return "crop";
  // 颜色、材质变异都属于焕彩果王。成熟配置与普通梦幻果王共用同一个标记。
  return plant.tagIds.some((id) => tags.ancestors(id).some((parent) => parent.id === 1289793810))
    ? "colorfulKingCrop"
    : "kingCrop";
}

function stagedPlant(
  plant: Plant,
  records: ReadonlyMap<number, Plant>,
): PlantCultivation | undefined {
  if (plant.plantType === "flower") return "flower";
  if (plant.tagIds.includes(31)) return "shrub";
  if (!plant.tagIds.includes(23)) return;
  // 竹笋也使用果实产出通道，摇果树教程只适用于掉落树生水果的树木。
  const hasFruit = plant.drops?.some(
    (drop) => drop.source === "fruit" && records.get(drop.itemId)?.tagIds.includes(54),
  );
  return hasFruit ? "fruitTree" : "tree";
}

export function indexCultivation(
  seeds: readonly { id: number; growth: Growth }[],
  plants: ReadonlyMap<number, Plant>,
  tags: GameplayTagIndex,
) {
  const result = new Map<number, PlantCultivation | null>();
  function assign(id: number, type: PlantCultivation) {
    const previous = result.get(id);
    // 同一收获物或阶段可能关联多个种子。冲突时保留通用的生长阶段，省略专属教程。
    result.set(id, previous === undefined || previous === type ? type : null);
  }
  for (const { id, growth } of seeds) {
    const types = new Set<PlantCultivation>();
    for (const { stageItemId, relatedPlantId } of growth.stages) {
      if (relatedPlantId === null) continue;
      const plant = plants.get(relatedPlantId);
      if (!plant) continue;
      const type =
        growth.kind === "crop"
          ? cropForm(
              growth.matureStages.find((form) => form.stageId === stageItemId)?.tag ?? null,
              plant,
              tags,
            )
          : stagedPlant(plant, plants);
      if (!type) continue;
      types.add(type);
      assign(stageItemId, type);
      assign(relatedPlantId, type);
    }
    if (growth.kind === "staged" && types.size !== 1) continue;
    const common = growth.kind === "crop" ? "crop" : types.values().next().value;
    if (!common) continue;
    assign(id, common);
    for (const { stageItemId, relatedPlantId } of growth.stages)
      if (relatedPlantId === null) assign(stageItemId, common);
  }
  return result;
}

import type { PlantGrowth, PlantSeed, PlantStock, StageSeed } from "./model";

type CropGrowth = Extract<PlantGrowth, { kind: "crop" }>;

export function indexStageSeeds(seeds: readonly PlantSeed[]) {
  const sources = new Map<number, StageSeed[]>();
  for (const { id, name, image, rarity, growth } of seeds) {
    const seed = { id, name, image, rarity };
    for (const stage of growth.stages) {
      const related = sources.get(stage.stageItemId) ?? [];
      related.push(seed);
      sources.set(stage.stageItemId, related);
    }
  }
  return sources;
}

export function isNormalMatureForm(form: CropGrowth["matureStages"][number]) {
  return form.tag === "CROP_TAG_NORMAL" || form.rank === "CROP_RANK_NORMAL";
}

export function cropGrowthStages(growth: CropGrowth) {
  const byId = new Map(growth.stages.map((stage) => [stage.stageItemId, stage]));
  const resolveStages = (ids: readonly number[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const initialIds = growth.initialStageIds;
  const regrowthIds = growth.regrowthStageIds ?? [];
  const repeatsInitial =
    regrowthIds.length > 0 &&
    regrowthIds.length === initialIds.length &&
    regrowthIds.every((id, index) => id === initialIds[index]);
  const representative = growth.matureStages.find(isNormalMatureForm) ?? growth.matureStages[0];
  const sequenceIds = [...initialIds];
  if (representative) sequenceIds.push(representative.stageId);
  if (growth.witheredStageId !== null) sequenceIds.push(growth.witheredStageId);
  return {
    sequence: resolveStages(sequenceIds),
    mature: resolveStages(growth.matureStages.map((form) => form.stageId)),
    regrowth: repeatsInitial ? ("repeat-initial" as const) : resolveStages(regrowthIds),
  };
}

export function plantMatureForms(
  seeds: readonly PlantSeed[],
  relatedPlantId: number,
  stocks: readonly Pick<PlantStock, "id" | "name" | "image">[],
) {
  type Stage = PlantGrowth["stages"][number];
  const forms = new Map<string, { key: string; stage: Stage; seeds: PlantSeed[] }>();
  for (const seed of seeds) {
    const { growth } = seed;
    if (growth.kind !== "crop") continue;
    const stagesById = new Map(growth.stages.map((stage) => [stage.stageItemId, stage]));
    for (const id of new Set(growth.matureStages.map((stage) => stage.stageId))) {
      const stage = stagesById.get(id);
      if (stage?.relatedPlantId !== relatedPlantId) continue;
      if (
        stocks.some(
          (stock) =>
            stock.id === stage.stageItemId &&
            stock.name === stage.name &&
            stock.image === stage.image,
        )
      )
        continue;
      const key = JSON.stringify([stage.stageItemId, stage.name, stage.image]);
      const form = forms.get(key);
      if (form) form.seeds.push(seed);
      else forms.set(key, { key, stage, seeds: [seed] });
    }
  }
  return [...forms.values()];
}

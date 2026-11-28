import type { HarvestablePlant, PlantGrowth, PlantSeed, StageSeed } from "./model";

type CropGrowth = Extract<PlantGrowth, { kind: "crop" }>;

export function indexStageSeeds(seeds: readonly PlantSeed[]) {
  const sources = new Map<number, StageSeed[]>();
  for (const { id, name, image, growth } of seeds) {
    const roles = new Map<number, string[]>();
    const add = (stageId: number, role: string) => {
      const labels = roles.get(stageId) ?? [];
      labels.push(role);
      roles.set(stageId, labels);
    };
    if (growth.kind === "crop") {
      growth.initialStageIds.forEach((stageId, index) =>
        add(stageId, `初次生长 · 第 ${index + 1} 阶段`),
      );
      growth.regrowthStageIds.forEach((stageId, index) =>
        add(stageId, `再次生长 · 第 ${index + 1} 阶段`),
      );
      for (const { stageId } of growth.matureStages) add(stageId, "成熟形态");
      if (growth.witheredStageId !== null) add(growth.witheredStageId, "枯萎");
    } else {
      growth.stages.forEach((stage, index) =>
        add(stage.id, `第 ${index + 1} / ${growth.stages.length} 阶段`),
      );
    }
    for (const [stageId, labels] of roles) {
      const related = sources.get(stageId) ?? [];
      related.push({ id, name, image, note: labels.join("、") });
      sources.set(stageId, related);
    }
  }
  return sources;
}

export function isNormalMatureForm(form: CropGrowth["matureStages"][number]) {
  return form.tag === "CROP_TAG_NORMAL" || form.rank === "CROP_RANK_NORMAL";
}

export function cropGrowthStages(growth: CropGrowth) {
  const byId = new Map(growth.stages.map((stage) => [stage.id, stage]));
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
  plantId: number,
  stocks: readonly Pick<HarvestablePlant, "id" | "name" | "image">[],
) {
  type Stage = PlantGrowth["stages"][number];
  const forms = new Map<string, { key: string; stage: Stage; seeds: PlantSeed[] }>();
  for (const seed of seeds) {
    const { growth } = seed;
    if (growth.kind !== "crop") continue;
    const stagesById = new Map(growth.stages.map((stage) => [stage.id, stage]));
    for (const id of new Set(growth.matureStages.map((stage) => stage.stageId))) {
      const stage = stagesById.get(id);
      if (stage?.plantId !== plantId) continue;
      if (
        stocks.some(
          (stock) =>
            stock.id === stage.id && stock.name === stage.name && stock.image === stage.image,
        )
      )
        continue;
      const key = JSON.stringify([stage.id, stage.name, stage.image]);
      const form = forms.get(key);
      if (form) form.seeds.push(seed);
      else forms.set(key, { key, stage, seeds: [seed] });
    }
  }
  return [...forms.values()];
}

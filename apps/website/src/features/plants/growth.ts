import { entrySummary, type EntrySummary } from "@/features/omnidex/data/entry";
import type { PlantGrowth, PlantSeed, PlantsData, PlantStock } from "./model";

type CropGrowth = Extract<PlantGrowth, { kind: "crop" }>;
type Stage = PlantGrowth["stages"][number];

export type GrowthStep = EntrySummary & { harvest?: EntrySummary };
export type GrowthGroup =
  | { kind: "forms"; stages: GrowthStep[] }
  | {
      kind: "sequence";
      seed: Pick<PlantSeed, "id" | "name">;
      stages: GrowthStep[];
      mature: EntrySummary[];
      regrowth: EntrySummary[];
    };

export function indexPlantSeeds(seeds: readonly PlantSeed[]) {
  const sources = new Map<number, PlantSeed[]>();
  for (const seed of seeds) {
    // 树木等植物同时是阶段本身和种植结果，同一种子只关联一次。
    const ids = new Set([
      ...seed.plantIds,
      ...seed.growth.stages.map((stage) => stage.stageItemId),
    ]);
    for (const id of ids) {
      const related = sources.get(id) ?? [];
      related.push(seed);
      sources.set(id, related);
    }
  }
  return sources;
}

export function isNormalMatureForm(form: CropGrowth["matureStages"][number]) {
  return form.tag === "CROP_TAG_NORMAL" || form.rank === "CROP_RANK_NORMAL";
}

export function cropGrowthStages(growth: CropGrowth, currentId?: number) {
  const byId = new Map(growth.stages.map((stage) => [stage.stageItemId, stage]));
  const resolveStages = (ids: readonly number[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const initialIds = growth.initialStageIds;
  const regrowthIds = growth.regrowthStageIds;
  const repeatsInitial =
    regrowthIds.length === initialIds.length &&
    regrowthIds.every((id, index) => id === initialIds[index]);
  const forms = growth.matureStages.filter(
    ({ stageId }) =>
      currentId !== undefined &&
      (stageId === currentId || byId.get(stageId)?.relatedPlantId === currentId),
  );
  const mature = forms.length ? forms : growth.matureStages;
  const representative = mature.find(isNormalMatureForm) ?? mature[0];
  const sequenceIds = [...initialIds];
  if (representative) sequenceIds.push(representative.stageId);
  if (growth.witheredStageId !== null) sequenceIds.push(growth.witheredStageId);
  return {
    sequence: resolveStages(sequenceIds),
    mature: mature.length > 1 ? resolveStages(mature.map((form) => form.stageId)) : [],
    regrowth: repeatsInitial ? [] : resolveStages(regrowthIds),
  };
}

function stageEntry({ stageItemId, name, image, rarity }: Stage): EntrySummary {
  return { id: stageItemId, name, image, rarity };
}

export function seedGrowth(
  { id, name, growth }: PlantSeed,
  stocks: readonly PlantStock[],
  currentId?: number,
): GrowthGroup {
  const { sequence, mature, regrowth } =
    growth.kind === "crop"
      ? cropGrowthStages(growth, currentId)
      : { sequence: growth.stages, mature: [], regrowth: [] };
  return {
    kind: "sequence",
    seed: { id, name },
    stages: sequence.map((stage) => {
      const item = stageEntry(stage);
      if (stage.relatedPlantId === null) return item;
      // 代表株只在查看共同的收获物时标明产出，避免其余形态被误认为产出相同。
      if (mature.length && stage.relatedPlantId !== currentId) return item;
      const stock = stocks.find((stock) => stock.id === item.id);
      return stock && "harvest" in stock ? { ...item, harvest: stock.harvest } : item;
    }),
    mature: mature.map(stageEntry),
    regrowth: regrowth.map(stageEntry),
  };
}

export function plantGrowth(data: PlantsData, id: number, stocks: readonly PlantStock[]) {
  const seeds = data.seedsByPlantId.get(id) ?? [];
  const growth = seeds.map((seed) => seedGrowth(seed, data.stocks, id));
  for (const stock of stocks) {
    const flower = data.flowerStagesById.get(stock.id);
    if (
      !flower ||
      growth.some((group) => group.stages.some((stage) => stage.id === flower.stock.id))
    )
      continue;
    // 部分杂交花苗只能确认同色归属，单独列出形态，不推断先后关系。
    growth.push({
      kind: "forms",
      stages: [...flower.stages, { ...flower.stock, harvest: flower.flower }],
    });
  }
  return { seeds: seeds.map(entrySummary), growth };
}

import { growthPlantIds } from "@loomix/schema/catalog";
import { profile } from "../../../../profile.ts";
import type { ObservedGrowth, ObservedSeed } from "./schema.ts";
import type { PlantingContext } from "./growth.ts";
import { plantingItemName, readCropGrowth, readStagedGrowth } from "./growth.ts";
import { plainText } from "../model.ts";
import {
  CollectionEvidenceBuilder,
  localizedSources,
  tableSource,
} from "../collection/evidence.ts";
import type { CollectionSource } from "../collection/evidence.ts";
import type { TableRow } from "../../../types.ts";

export interface PlantExclusion {
  id: number;
  reason:
    | "missing_use_configuration"
    | "random_planting_outside_scope"
    | "no_formal_plant"
    | "outside_admitted_crop_growth"
    | "no_listed_flower";
  sources: CollectionSource[];
}

function seedObservation(context: PlantingContext, id: number, display: TableRow | undefined) {
  const { tables } = context;
  const fields = profile.fields.ui;
  const seed: ObservedSeed = {
    id,
    name: plantingItemName(context, id),
    description: plainText(tables.text(display, fields.description)),
    rarity: display ? tables.uint(display, fields.rarity, 0) : null,
    image: null,
    growthId: id,
  };
  return { seed, display };
}

function recordEvidence(
  context: PlantingContext,
  builder: CollectionEvidenceBuilder,
  observation: ReturnType<typeof seedObservation>,
  growth: ObservedGrowth,
  sources: CollectionSource[],
  crop: TableRow | undefined,
) {
  const { tables, main } = context;
  const { seed, display } = observation;
  const put = (
    owner: "seed" | "growth",
    field: string,
    value: unknown,
    proofSources: CollectionSource[],
    reason?: string,
    nullStatus?: "absent",
  ) =>
    builder.put(
      owner,
      seed.id,
      field,
      value,
      proofSources,
      "客户端明确 ID 关系",
      "保留确认的配置值；不推断运行时规则",
      reason,
      nullStatus,
    );
  for (const field of ["id", "name"] as const)
    put(
      "seed",
      field,
      seed[field],
      localizedSources(tables, main.get(seed.id), field === "id" ? [0] : [0, 1]),
    );
  put("seed", "growthId", seed.growthId, sources);
  for (const field of ["description", "rarity"] as const)
    put(
      "seed",
      field,
      seed[field],
      localizedSources(tables, display, [0, profile.fields.ui[field]]),
      "seed_display_configuration_missing",
    );
  for (const [field, value] of Object.entries(growth)) {
    if (field === "stages") continue;
    if (field === "regrowthStageIds" && crop)
      put(
        "growth",
        field,
        value,
        [tableSource(tables, crop, [0, 6])],
        "regrowth_stages_not_configured",
        "absent",
      );
    else put("growth", field, value, sources, "elapsed_days_not_confirmed");
  }
  growth.stages.forEach((stage) => {
    for (const field of ["stageItemId", "name", "relatedPlantId"] as const)
      put(
        "growth",
        `stages.${stage.stageItemId}.${field}`,
        stage[field],
        [...sources, ...localizedSources(tables, main.get(stage.stageItemId), [0, 1])],
        "no_confirmed_formal_plant_association",
      );
  });
}

export function readPlantings(context: PlantingContext) {
  const { tables, main, scope } = context;
  const crops = tables.byId(profile.roots.crops),
    uses = tables.byId(profile.roots.itemUses);
  const admitted: {
    id: number;
    crop: TableRow | undefined;
    growth: ObservedGrowth;
    sources: CollectionSource[];
  }[] = [];
  const exclusions: PlantExclusion[] = [];
  const investigation: ReturnType<typeof readStagedGrowth>["investigation"] = [];
  const evidence = new CollectionEvidenceBuilder();
  const candidates = [...main]
    .flatMap(([id, row]) =>
      id !== null && (crops.has(id) || tables.uint(row, 2) === 77) ? [id] : [],
    )
    .sort((a, b) => a - b);
  for (const id of candidates) {
    const crop = crops.get(id);
    let result: { growth: ObservedGrowth; sources: CollectionSource[] };
    if (crop) {
      if (!tables.vector(crop, 10)?.some((product) => scope.groups.get(product) === "plants.item"))
        continue;
      result = readCropGrowth(context, crop);
    } else {
      const use = uses.get(id);
      if (!use) {
        exclusions.push({
          id,
          reason: "missing_use_configuration",
          sources: [tableSource(tables, main.get(id)!, [0, 2])],
        });
        continue;
      }
      const effect = tables.string(use, 1);
      if (effect === "ITEM_USE_EFFECT_PLANT_RANDOM_SEEDLING") {
        exclusions.push({
          id,
          reason: "random_planting_outside_scope",
          sources: [tableSource(tables, use, [0, 1, 2])],
        });
        continue;
      }
      if (
        !effect ||
        !["ITEM_USE_EFFECT_PLANT_TREE_SEEDLING", "ITEM_USE_EFFECT_PLANT_FIXED_SEEDLING"].includes(
          effect,
        )
      )
        throw new Error(`Unknown seed effect ${id}:${effect}`);
      const staged = readStagedGrowth(context, id, use);
      investigation.push(...staged.investigation);
      result = staged;
      if (!growthPlantIds(result.growth).length) {
        exclusions.push({ id, reason: "no_formal_plant", sources: result.sources });
        continue;
      }
    }
    admitted.push({ id, crop, ...result });
  }
  const fields = profile.fields.ui;
  const displayRows = tables.byId(
    profile.roots.ui,
    (row) => [tables.uint(row, fields.rarity, 0), tables.uint(row, fields.description)],
    new Set(admitted.map(({ id }) => id)),
  );
  const seeds = admitted.map(({ id, crop, growth, sources }) => {
    const observation = seedObservation(context, id, displayRows.get(id));
    recordEvidence(context, evidence, observation, growth, sources, crop);
    return observation.seed;
  });
  return {
    seeds,
    growths: admitted.map(({ growth }) => growth),
    evidence: evidence.records,
    exclusions,
    investigation: [...new Map(investigation.map((record) => [record.id, record])).values()].sort(
      (a, b) => a.id - b.id,
    ),
  };
}

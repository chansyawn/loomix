import type { ItemOf } from "@loomix/schema/catalog";
import { profile } from "../../../../profile.ts";
import type { TableFieldSource } from "../../../evidence/domain-schema.ts";
import { fieldSource } from "../../../evidence/table.ts";
import type { ObservedItemOf, SourceProof } from "../../../model.ts";
import type { TableRow } from "../../../types.ts";
import type { imageCollector } from "../../images.ts";
import { localizedSources, tableSource } from "../collection/evidence.ts";
import type { ContentContext } from "../context.ts";
import { plainText } from "../model.ts";
import { flowerStageReader } from "./flower-stages.ts";
import { plantIcons } from "./images.ts";
import type { PlantExclusion } from "./read.ts";
import type { ObservedGrowth } from "./schema.ts";

type Admission = (
  | Pick<ItemOf<"cropPlant">, "kind" | "harvestItemId">
  | Pick<ItemOf<"flowerPlant">, "kind" | "harvestItemId" | "seedlingItemId" | "budItemId">
  | { kind: "growthStage" }
) & {
  sources: TableFieldSource[];
};

export function readPlantStages(
  context: ContentContext,
  growths: readonly ObservedGrowth[],
  existing: ReadonlyMap<number, string>,
  images: Pick<ReturnType<typeof imageCollector>, "need">,
  tagIds: (id: number) => number[],
  areaLoad: (id: number) => number | null,
) {
  const { tables, main, scope } = context;
  const admissions = new Map<number, Admission>();
  const proofs: SourceProof[] = [];
  const exclusions: PlantExclusion[] = [];
  const crops = tables.byId(profile.roots.crops),
    mature = tables.byId(profile.roots.matureCrops);
  for (const growth of growths) {
    if (growth.kind !== "crop") continue;
    const crop = crops.get(growth.id)!;
    const products = tables.vector(crop, 10) ?? [];
    for (const { stageId } of growth.matureStages) {
      const stage = mature.get(stageId);
      const harvestItemId = tables.uint(stage, 1);
      if (
        !stage ||
        harvestItemId === null ||
        !products.includes(harvestItemId) ||
        scope.subgroupIds.get(harvestItemId) !== 301
      )
        throw new Error(`Invalid crop harvest ${growth.id}:${stageId}`);
      const sources = [fieldSource(crop, [0, 8, 10]), fieldSource(stage, [0, 1])];
      const previous = admissions.get(stageId);
      if (previous && (previous.kind !== "cropPlant" || previous.harvestItemId !== harvestItemId))
        throw new Error(`Conflicting crop harvest ${stageId}`);
      if (previous) previous.sources.push(sources[0]);
      else admissions.set(stageId, { kind: "cropPlant", harvestItemId, sources });
    }
  }
  for (const row of mature.values()) {
    const id = tables.id(row);
    if (!admissions.has(id))
      exclusions.push({
        id,
        reason: "outside_admitted_crop_growth",
        sources: [tableSource(tables, row, [0, 1])],
      });
  }
  const readFlowerStages = flowerStageReader(context);
  const flowerStages = new Map<number, TableFieldSource[]>();
  for (const row of tables.byId(profile.roots.flowerStages).values()) {
    const id = tables.id(row);
    const targets = new Set([1, 2].flatMap((field) => tables.uint(row, field) ?? []));
    const harvestItemId = [...targets].find(
      (target) =>
        scope.groups.get(target) === "plants.item" && scope.subgroupIds.get(target) === 302,
    );
    if (harvestItemId === undefined) {
      exclusions.push({
        id,
        reason: "no_listed_flower",
        sources: [tableSource(tables, row, [0, 1, 2])],
      });
      continue;
    }
    if (targets.size !== 1 || admissions.has(id))
      throw new Error(`Conflicting flower harvest ${id}`);
    const { seedlingItemId, seedlingSources, budItemId, budSources } = readFlowerStages(
      row,
      harvestItemId,
    );
    admissions.set(id, {
      kind: "flowerPlant",
      harvestItemId,
      seedlingItemId,
      budItemId,
      sources: [fieldSource(row, [0, 1, 2])],
    });
    for (const [field, stageId, sources] of [
      ["seedlingItemId", seedlingItemId, seedlingSources],
      ["budItemId", budItemId, budSources],
    ] as const) {
      if (flowerStages.has(stageId)) throw new Error(`Conflicting flower stage ${stageId}`);
      flowerStages.set(stageId, sources);
      proofs.push({
        owner: "item",
        id,
        field,
        sources,
        status: "confirmed",
        ruleId: "client.plants.flower_stage",
        reasonCode: null,
      });
    }
  }
  for (const growth of growths) {
    for (const { stageItemId: id } of growth.stages) {
      const kind = existing.get(id);
      if (kind !== undefined) {
        if (kind !== "plant" || admissions.has(id))
          throw new Error(`Conflicting ${kind} identity for seed ${growth.id}, stage ${id}`);
      } else if (!admissions.has(id)) admissions.set(id, { kind: "growthStage", sources: [] });
    }
  }
  for (const [id, sources] of flowerStages) {
    const admission = admissions.get(id);
    if (existing.has(id) || (admission && admission.kind !== "growthStage"))
      throw new Error(`Conflicting flower stage identity ${id}`);
    // 种子链内阶段已有准入依据，链外阶段使用花株的关联依据。
    if (!admission) admissions.set(id, { kind: "growthStage", sources });
  }
  const display = tables.byId(
    profile.roots.ui,
    (row) => [
      tables.uint(row, 15, 0),
      tables.uint(row, 27),
      tables.string(row, 4),
      tables.string(row, 5),
    ],
    new Set(admissions.keys()),
  );
  const items = [...admissions].map(
    ([id, admission]): ObservedItemOf<"cropPlant" | "flowerPlant" | "growthStage"> => {
      const { sources, ...identity } = admission;
      const row = main.get(id),
        ui = display.get(id);
      const name = plainText(tables.text(row, 1));
      if (!row || !name) throw new Error(`Missing plant stage identity ${id}`);
      const description = plainText(tables.text(ui, 27));
      const rarity = ui ? tables.uint(ui, 15, 0) : null;
      const localized = (entry: TableRow | undefined, fields: number[]) =>
        localizedSources(tables, entry, fields).map(({ file, table, rowOffset, fields }) => ({
          kind: "table" as const,
          file,
          table,
          rowOffset,
          fields,
        }));
      for (const [field, value, evidence] of [
        ...(sources.length ? [["kind", identity.kind, sources] as const] : []),
        ...(identity.kind === "growthStage"
          ? []
          : [["harvestItemId", identity.harvestItemId, sources] as const]),
        ["name", name, localized(row, [0, 1])],
        ["description", description, localized(ui, [0, 27])],
        ["rarity", rarity, ui ? [fieldSource(ui, [0, 15])] : []],
      ] as const) {
        proofs.push({
          owner: "item",
          id,
          field,
          status: value === null ? "unresolved" : "confirmed",
          sources: evidence,
          ruleId:
            identity.kind === "growthStage"
              ? "client.plants.growth_stage"
              : "client.plants.harvestable",
          reasonCode: value === null ? "display_field_unresolved" : null,
        });
      }
      const icons = plantIcons(context, id, ui);
      const use = images.need(
        { kind: "item", id, field: "image" },
        icons.matches,
        "icon",
        ui
          ? [fieldSource(ui, [0, 4, 5])]
          : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
        "plant_image_not_configured_or_matched",
        false,
        icons.references.flatMap((icon) => icon.reference || []),
      );
      return {
        ...identity,
        id,
        name,
        description,
        rarity,
        tagIds: tagIds(id),
        areaLoad: areaLoad(id),
        image: { use },
      };
    },
  );
  return { items, proofs, exclusions };
}

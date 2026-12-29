import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import { entityLoadsSchema } from "../extraction/source/catalog/area-load.ts";
import type { readFixedConfig } from "../extraction/source/decode/config-assets.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";
import { groupBy } from "../workflow/group-by.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyAreaLoads(
  dataset: Dataset,
  fields: readonly FieldProvenance[],
  tables: Tables,
  config: ReturnType<typeof readFixedConfig>,
) {
  const { playerTable, limitKey, entityTable, expected } = profile.areaLoad;
  const limits = tables.rows(playerTable).filter((row) => tables.id(row) === limitKey);
  assert.equal(limits.length, 1, "Unique outdoor area load limit");
  assert.equal(dataset.construction.areaLoad?.defaultLimit, tables.uint(limits[0], 1));
  verifyFieldSources(fields, "construction", "config", "areaLoad.defaultLimit", [
    fieldSource(limits[0]!, [0, 1]),
  ]);

  const main = tables.byId(profile.roots.items);
  const entities = groupBy(tables.rows(entityTable), (row) => tables.id(row));
  const rows = entityLoadsSchema.parse(config.data);
  const byItem = groupBy(rows.entries(), ([, row]) => row.id);
  const proofs = fields.filter((field) => field.fieldPath === "areaLoad");
  const items = new Map(dataset.catalog.items.map((item) => [item.id, item]));
  const coverage: Record<string, number> = {};
  for (const item of items.values()) {
    if (!("areaLoad" in item)) continue;
    const { id, kind, areaLoad } = item;
    const base = main.get(id);
    assert.ok(base, `Missing item for area load ${id}`);
    const type = tables.uint(base, 2);
    assert.notEqual(type, profile.areaLoad.droppedItemType);
    const matches = byItem.get(id)?.filter(([, row]) => row.type === type) ?? [];
    assert.ok(matches.length <= 1, `Conflicting area loads for item ${id}`);
    const match = matches[0];
    assert.equal(areaLoad, match?.[1].loadValue ?? null, `Primary entity load ${id}`);
    const sources = entities.get(id)?.filter((row) => tables.uint(row, 1) === type);
    assert.ok(sources?.length, `Missing area load entity ${id}`);
    verifyFieldSources(
      proofs,
      "catalog.items",
      id,
      "areaLoad",
      [
        fieldSource(base, [0, 2]),
        ...sources.map((row) => fieldSource(row, [0, 1])),
        { ...config.source, pointer: match ? `/${match[0]}/loadValue` : "" },
      ],
      match ? "confirmed" : "absent",
      match ? null : "primary_entity_load_not_configured",
    );
    if (areaLoad !== null) coverage[kind] = (coverage[kind] ?? 0) + 1;
    if (kind === "seed") {
      for (const { stageItemId } of item.growth.stages) {
        const stage = items.get(stageItemId);
        assert.ok(stage && "areaLoad" in stage);
        assert.equal(
          stage.areaLoad,
          areaLoad,
          `Review planting load for seed ${id}, stage ${stageItemId}`,
        );
      }
    }
  }
  assert.deepEqual(coverage, expected, "Review area load coverage by item kind");
}

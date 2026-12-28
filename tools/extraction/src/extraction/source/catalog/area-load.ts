import assert from "node:assert/strict";
import { AreaLoadSchema } from "@loomix/schema/catalog";
import { IdSchema } from "@loomix/schema/common";
import { z } from "zod";
import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { SourceProof } from "../../model.ts";
import type { ContentContext } from "./context.ts";
import type { readFixedConfig } from "../decode/config-assets.ts";

export const entityLoadsSchema = z
  .object({
    id: IdSchema,
    type: IdSchema,
    loadValue: AreaLoadSchema.unwrap(),
  })
  .array()
  .min(1);

export function areaLoadReader(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  config: ReturnType<typeof readFixedConfig>,
  proofs: SourceProof[],
) {
  const { entityTable, droppedItemType } = profile.areaLoad;
  const entities = groupBy(
    tables.rows(entityTable),
    (row) => `${tables.id(row)}:${tables.uint(row, 1)}`,
  );
  const loads = new Map<string, { index: number; value: number }>();
  for (const [index, row] of entityLoadsSchema.parse(config.data).entries()) {
    const key = `${row.id}:${row.type}`;
    assert.ok(entities.has(key), `Missing entity for area load ${key}`);
    assert.ok(!loads.has(key), `Duplicate entity area load ${key}`);
    loads.set(key, { index, value: row.loadValue });
  }

  return (id: number) => {
    const item = main.get(id);
    const type = tables.uint(item, profile.fields.items.type);
    assert.ok(
      item && type && type !== droppedItemType,
      `Invalid primary entity type for area load ${id}`,
    );
    // 同一物品可以有多个实体形态，缺少主类型配置时必须保留空值。
    const key = `${id}:${type}`;
    const rows = entities.get(key);
    assert.ok(rows, `Missing primary entity ${key}`);
    const match = loads.get(key);
    proofs.push({
      owner: "item",
      id,
      field: "areaLoad",
      status: match ? "confirmed" : "absent",
      sources: [
        fieldSource(item, [0, profile.fields.items.type]),
        ...rows.map((row) => fieldSource(row, [0, 1])),
        { ...config.source, pointer: match ? `/${match.index}/loadValue` : "" },
      ],
      ruleId: "client.catalog.areaLoad",
      reasonCode: match ? null : "primary_entity_load_not_configured",
    });
    return match?.value ?? null;
  };
}

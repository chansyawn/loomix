import assert from "node:assert/strict";
import { IdSchema } from "@loomix/schema/common";
import { profile } from "../../../profile.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { Tables } from "../decode/tables.ts";
import type { PoolReference } from "./model.ts";

export function readEcologyPools(tables: Tables) {
  const { ecologyRules, ecologyMappings, ecologySelections, cropPests } = profile.roots;
  const references: PoolReference[] = [];
  const rules = tables.rows(ecologyRules).map((row) => {
    const id = tables.id(row);
    const sourceType = tables.string(row, 2);
    const action = tables.string(row, 3);
    const entityType = tables.string(row, 4);
    assert.ok(sourceType && action && entityType, `生态刷新规则 ${id} 缺少来源、动作或对象类型`);
    if (entityType === "ID_TYPE_PROP_PIT") {
      const raw = tables.string(row, 24);
      assert.ok(raw && /^\d+$/.test(raw), `土坑规则 ${id} 的奖励池无效`);
      references.push({
        kind: "digging",
        ruleId: id,
        poolId: Number(raw),
        source: fieldSource(row, [0, 4, 24]),
      });
    }
    return {
      id,
      sourceType,
      action,
      entityType,
      condition: tables.string(row, 8),
      weather: tables.string(row, 9),
      field18: tables.uint(row, 18),
      field19: tables.uint(row, 19),
      field20: tables.byte(row, 20),
      season: tables.string(row, 21),
      field22: tables.uint(row, 22),
      field23: tables.string(row, 23),
      source: fieldSource(row, [0, 2, 3, 4, 8, 9, 18, 19, 20, 21, 22, 23]),
    };
  });
  const ruleIds = new Set(rules.map(({ id }) => id));
  const selectionIds = new Set<number>();
  for (const row of tables.rows(ecologySelections)) {
    const selectionId = tables.id(row);
    selectionIds.add(selectionId);
    // 同一选择配置可按条件分行。两个池字段各自保留，尚无依据将其解释为昼夜。
    for (const poolField of [2, 3] as const) {
      references.push({
        kind: "ecology",
        selectionId,
        variant: tables.uint(row, 1),
        poolField,
        poolId: IdSchema.parse(tables.uint(row, poolField)),
        source: fieldSource(row, [0, 1, poolField]),
      });
    }
  }
  const mappings = tables.rows(ecologyMappings).map((row) => {
    const ruleId = tables.id(row);
    const selectionId = IdSchema.parse(tables.uint(row, 1));
    assert.ok(ruleIds.has(ruleId), `找不到生态刷新规则 ${ruleId}`);
    assert.ok(selectionIds.has(selectionId), `生态规则 ${ruleId} 缺少选择配置 ${selectionId}`);
    return {
      ruleId,
      selectionId,
      selector: tables.uint(row, 2),
      source: fieldSource(row, [0, 1, 2]),
    };
  });
  for (const row of tables.rows(cropPests)) {
    references.push({
      kind: "cropPest",
      configId: tables.id(row),
      poolId: IdSchema.parse(tables.uint(row, 2)),
      source: fieldSource(row, [0, 2]),
    });
  }
  return { ecology: { rules, mappings }, references };
}

import assert from "node:assert/strict";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { detailInvestigationSchema } from "../extraction/source/catalog/collection/details/investigation.ts";
import type { z } from "zod";
import { profile } from "../profile.ts";
import type { Item } from "@loomix/schema/catalog";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyTreeFruit(
  items: readonly Item[],
  tables: Tables,
  evidence: readonly FieldProvenance[],
) {
  const table = profile.roots.treeGrowth;
  const rows = tables.rows(table);
  for (const item of items) {
    if (item.kind !== "plant") continue;
    const tree = rows.find((row) => tables.id(row) === item.id);
    const fruit = tables.uint(tree, 1);
    assert.equal(item.fruitItemId, fruit, `树木果实不符 ${item.id}`);
    verifyFieldSources(
      evidence,
      "catalog.items",
      item.id,
      "fruitItemId",
      tree ? [fieldSource(tree, [0, 1])] : [{ kind: "tableScan", file: "prepared/ed.obb", table }],
      fruit === null ? "absent" : "confirmed",
      fruit === null ? "tree_fruit_not_configured" : null,
    );
  }
}

export function verifyTreeInvestigation(
  tables: Tables,
  records: z.infer<typeof detailInvestigationSchema>["records"],
): void {
  const actual = records.filter((record) => record.field === "treeHarvest");
  const expected = tables.rows(profile.roots.treeGrowth).map((tree) => {
    const poolId = tables.uint(tree, 5);
    const rows = tables
      .rows(profile.roots.randomPools)
      .filter((row) => poolId !== null && tables.id(row) === poolId);
    const weights = rows.map((row) => tables.uint(row, 5));
    const rules = tables.rows(profile.roots.itemDropLimits);
    const source = (row: (typeof rows)[number], fields: number[]) => ({
      file: "prepared/ed.obb",
      table: row.root,
      row: tables.id(row),
      rowOffset: row.rowOffset,
      fields,
    });
    return {
      id: tables.id(tree),
      field: "treeHarvest",
      status: "unconfirmed",
      reason: "fruit_count_weights_and_drop_runtime_rules_need_independent_confirmation",
      candidates: {
        fruitId: tables.uint(tree, 1),
        fruitCountCandidate: tables.uint(tree, 2),
        fruitWeights: tables.string(tree, 3),
        poolId,
        poolResolved: poolId === null ? null : rows.length > 0,
        totalWeight:
          !weights.length || weights.includes(null)
            ? null
            : weights.reduce<number>((sum, weight) => sum + weight!, 0),
        ruleTable336Candidates: rules.map((row) => ({
          id: tables.id(row),
          fields: [tables.uint(row, 1), tables.uint(row, 2)],
        })),
      },
      sources: [
        source(tree, [0, 1, 2, 3, 5]),
        ...rows.map((row) => source(row, [0, 1, 2, 3, 4, 5, 15])),
        ...rules.map((row) => source(row, [0, 1, 2])),
      ],
    };
  });
  assert.deepEqual(actual, expected, "Independent tree investigation including exclusions");
}

import type { ContentContext } from "../../context.ts";
import { tableSource, type CollectionSource } from "../evidence.ts";
import { profile } from "../../../../../profile.ts";
import type { RandomPool } from "../../../random-pools/model.ts";

function treePoolSources(pool: RandomPool): CollectionSource[] {
  return pool.entries.map(({ source }) => ({
    file: "prepared/ed.obb",
    table: source.table,
    row: pool.id,
    rowOffset: source.rowOffset,
    fields: [0, 1, 2, 3, 4, 5, 15],
  }));
}

export function treeInvestigation({ tables, randomPools }: ContentContext) {
  const rules = tables.rows(profile.roots.itemDropLimits);
  return tables.rows(profile.roots.treeGrowth).map((tree) => {
    const poolId = tables.uint(tree, 5);
    const pool = poolId === null ? undefined : randomPools.get(poolId);
    const weights = pool?.entries.map(({ weight }) => weight);
    return {
      id: tables.id(tree),
      field: "treeHarvest",
      status: "unconfirmed" as const,
      reason: "fruit_count_weights_and_drop_runtime_rules_need_independent_confirmation",
      candidates: {
        fruitId: tables.uint(tree, 1),
        fruitCountCandidate: tables.uint(tree, 2),
        fruitWeights: tables.string(tree, 3),
        poolId,
        poolResolved: poolId === null ? null : Boolean(pool),
        totalWeight: weights?.every((weight) => weight !== null)
          ? weights.reduce((sum, weight) => sum + weight, 0)
          : null,
        ruleTable336Candidates: rules.map((row) => ({
          id: tables.id(row),
          fields: [tables.uint(row, 1), tables.uint(row, 2)],
        })),
      },
      sources: [
        tableSource(tables, tree, [0, 1, 2, 3, 5]),
        ...(pool ? treePoolSources(pool) : []),
        ...rules.map((row) => tableSource(tables, row, [0, 1, 2])),
      ],
    };
  });
}

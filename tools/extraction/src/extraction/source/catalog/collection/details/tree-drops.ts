import type { ContentContext } from "../../context.ts";
import type { Drop } from "@loomix/schema/catalog";
import type { CollectionDetail } from "../../../../schema.ts";
import { tableSource, type CollectionSource } from "../evidence.ts";
import type { RandomPool } from "../../../random-pools/model.ts";
import type { DetailResult } from "./client.ts";
import { profile } from "../../../../../profile.ts";

// 图鉴按来源与物品记录关系，同一物品作为果实和伐木产物时分别保留。
export function projectTreeDrops(entries: CollectionDetail["treeDrops"]): Drop[] | null {
  if (!entries) return null;
  const drops = new Map<string, Drop>();
  for (const { itemId, poolId } of entries) {
    const source = poolId === null ? "fruit" : "felling";
    drops.set(`${source}:${itemId}`, { itemId, source });
  }
  return [...drops.values()];
}

export function treePoolSources(pool: RandomPool): CollectionSource[] {
  return pool.entries.map(({ source }) => ({
    file: "prepared/ed.obb",
    table: source.table,
    row: pool.id,
    rowOffset: source.rowOffset,
    fields: [0, 1, 2, 3, 4, 5, 15],
  }));
}

export function treeDrops(
  context: ContentContext,
  id: number,
): DetailResult<CollectionDetail["treeDrops"]> {
  const { tables } = context;
  const tree = tables.byId(profile.roots.treeGrowth).get(id);
  if (!tree) return { value: null, sources: [], reason: "no_tree_configuration" };
  const sources = [tableSource(tables, tree, [0, 1, 2, 3, 5])];
  const poolId = tables.uint(tree, 5);
  const value: NonNullable<CollectionDetail["treeDrops"]> = [];
  const fruitId = tables.uint(tree, 1);
  if (fruitId !== null) {
    if (!context.main.has(fruitId)) throw new Error(`Unresolved tree fruit ${id}:${fruitId}`);
    value.push({ itemId: fruitId, poolId: null, weight: null });
  }
  let weighted = false;
  if (poolId !== null) {
    const pool = context.randomPools.get(poolId);
    if (!pool) throw new Error(`Missing tree drop group ${id}:${poolId}`);
    sources.push(...treePoolSources(pool));
    let total = 0;
    for (const { itemId, weight, source } of pool.entries) {
      if (!context.main.has(itemId)) throw new Error(`Unresolved tree drop item ${id}:${itemId}`);
      if (weight === null || !Number.isSafeInteger(weight) || weight < 0)
        throw new Error(`Invalid tree drop weight ${id}:${source.rowOffset}`);
      total += weight;
      value.push({ itemId, poolId, weight });
    }
    if (!Number.isSafeInteger(total)) throw new Error(`Invalid tree drop total ${id}`);
    weighted = total > 0 && pool.entries.every(({ policy }) => policy === 2);
  }
  return {
    value: value.length ? value : null,
    sources,
    reason: weighted
      ? "fruit_probability_quantity_and_drop_runtime_rules_unconfirmed"
      : "drop_mode_or_positive_total_weight_unconfirmed",
  };
}

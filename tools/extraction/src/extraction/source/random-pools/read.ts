import assert from "node:assert/strict";
import { z } from "zod";
import { profile } from "../../../profile.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { ContentContext } from "../catalog/context.ts";
import type { Tables } from "../decode/tables.ts";
import type { DiscoveryEvidence } from "../vignettes/inputs.ts";
import type { RandomPool, RandomPoolRecords } from "./model.ts";
import { readPoolReferences } from "./references.ts";

export function readPoolIndex(tables: Tables): Map<number, RandomPool> {
  const pools = new Map<number, RandomPool>();
  for (const row of tables.rows(profile.roots.randomPools)) {
    const id = tables.id(row);
    const itemId = tables.uint(row, 2);
    assert.ok(itemId, `随机池 ${id} 的候选行 ${row.rowOffset} 缺少物品`);
    let pool = pools.get(id);
    if (!pool) {
      pool = { id, entries: [] };
      pools.set(id, pool);
    }
    pool.entries.push({
      policy: tables.uint(row, 1),
      itemId,
      quantity: tables.uint(row, 4),
      weight: tables.uint(row, 5),
      field6: tables.uint(row, 6),
      field7: tables.uint(row, 7),
      label: tables.string(row, 9),
      trackerId: tables.uint(row, 11),
      tier: tables.uint(row, 12),
      field14: tables.uint(row, 14),
      limitCode: tables.uint(row, 15),
      source: fieldSource(row, [0, 1, 2, 4, 5, 6, 7, 9, 11, 12, 14, 15]),
    });
  }
  return pools;
}

export function readRandomPoolRecords(
  { tables, randomPools, main }: Pick<ContentContext, "tables" | "randomPools" | "main">,
  plants: ReadonlySet<number>,
  conditions: Pick<DiscoveryEvidence, "tracker">,
): RandomPoolRecords {
  const pools = [...randomPools.values()].sort((a, b) => a.id - b.id);
  const itemIds = new Set<number>();
  const trackerIds = new Set<number>();
  for (const pool of pools) {
    for (const { itemId, trackerId } of pool.entries) {
      itemIds.add(itemId);
      if (trackerId !== null) trackerIds.add(trackerId);
    }
  }
  const items = [...itemIds]
    .sort((a, b) => a - b)
    .map((id) => {
      const row = main.get(id);
      assert.ok(row, `找不到随机池候选物品 ${id}`);
      return { id, name: tables.text(row, 1), source: fieldSource(row, [0, 1]) };
    });
  const trackers = [...trackerIds]
    .sort((a, b) => a - b)
    .map((id) => {
      const rule = conditions.tracker(id);
      assert.ok(rule?.source.kind === "assetJson", `随机池追踪器 ${id} 缺失或已废弃`);
      return { id, condition: z.json().parse(rule.condition), source: rule.source };
    });
  const links = readPoolReferences(tables, plants);
  for (const ref of links.references) {
    const pool = randomPools.get(ref.poolId);
    assert.ok(pool, `${ref.kind} 引用了缺失的随机池 ${ref.poolId}，行 ${ref.source.rowOffset}`);
    if ("itemId" in ref) assert.ok(main.has(ref.itemId), `找不到物品 ${ref.itemId}（${ref.kind}）`);
    if (ref.kind === "choiceBox")
      assert.ok(
        ref.chooseCount <= pool.entries.length,
        `自选包 ${ref.itemId} 可选数量超出候选范围`,
      );
  }
  for (const gift of links.treasureGifts)
    assert.ok(main.has(gift.itemId), `找不到挖宝礼盒 ${gift.itemId}`);
  return { pools, items, trackers, ...links };
}

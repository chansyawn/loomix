import assert from "node:assert/strict";
import type { RandomPool } from "./model.ts";

export function simpleEntry(entry: RandomPool["entries"][number]) {
  return (
    entry.field6 === null &&
    entry.field7 === null &&
    entry.trackerId === null &&
    entry.tier === null &&
    entry.field14 === null &&
    entry.limitCode === null
  );
}

export function readWeightedRewards(pool: RandomPool, kind: "礼盒" | "友邻小游戏") {
  const seen = new Set<number>();
  return pool.entries.map((entry) => {
    const { itemId, quantity, weight, policy } = entry;
    // 小游戏的策略 1 只确认了单项满权重交付，不能把独立判定的多项按比例归一化。
    const fixed =
      kind === "友邻小游戏" && policy === 1 && pool.entries.length === 1 && weight === 10000;
    assert.ok(
      (policy === 2 || fixed) && simpleEntry(entry) && quantity && weight && !seen.has(itemId),
      `${kind}池 ${pool.id} 的候选 ${itemId} 需复核，不能只发布部分奖励`,
    );
    seen.add(itemId);
    return { itemId, quantity, weight };
  });
}

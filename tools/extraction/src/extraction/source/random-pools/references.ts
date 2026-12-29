import assert from "node:assert/strict";
import { IdSchema } from "@loomix/schema/common";
import { z } from "zod";
import { profile } from "../../../profile.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { Tables } from "../decode/tables.ts";
import { readResourcePoolReferences } from "../starsea/resources.ts";
import { readEcologyPools } from "./ecology.ts";
import type { PoolReference, RandomPoolRecords } from "./model.ts";

const { roots } = profile;

function harvestReferences(tables: Tables, plants: ReadonlySet<number>) {
  const references: PoolReference[] = [];
  for (const row of tables.rows(roots.treeGrowth)) {
    const itemId = tables.id(row);
    const poolId = tables.uint(row, 5);
    if (plants.has(itemId) && poolId !== null)
      references.push({
        kind: "felling",
        itemId,
        poolId,
        gatherCount: IdSchema.parse(tables.uint(row, 6)),
        source: fieldSource(row, [0, 5, 6]),
      });
  }
  for (const row of tables.rows(roots.mineralDrops)) {
    const poolId = tables.uint(row, 4);
    if (poolId !== null)
      references.push({
        kind: "mining",
        itemId: tables.id(row),
        poolId,
        gatherCount: IdSchema.parse(tables.uint(row, 5)),
        source: fieldSource(row, [0, 4, 5]),
      });
  }
  return references;
}

function sceneReferences(tables: Tables): PoolReference[] {
  return tables.rows(roots.sceneRewards).map((row) => {
    const itemId = tables.id(row);
    const raw = tables.string(row, 3);
    assert.ok(raw && /^\d+$/.test(raw), `场景物品 ${itemId} 的奖励池无效`);
    return {
      kind: "scene",
      itemId,
      actionCode: IdSchema.parse(tables.uint(row, 2)),
      poolId: Number(raw),
      source: fieldSource(row, [0, 2, 3]),
    };
  });
}

function boxReferences(tables: Tables) {
  const references: PoolReference[] = [];
  for (const row of tables.rows(roots.itemUses)) {
    const effect = tables.string(row, 1);
    if (
      effect !== "ITEM_USE_EFFECT_OPEN_RANDOM_BOX" &&
      effect !== "ITEM_USE_EFFECT_OPEN_N_CHOOSE_K_BOX"
    )
      continue;
    const itemId = tables.id(row);
    const raw = tables.string(row, 2);
    const source = fieldSource(row, [0, 1, 2]);
    if (effect === "ITEM_USE_EFFECT_OPEN_RANDOM_BOX") {
      assert.ok(raw && /^\d+$/.test(raw), `随机礼盒 ${itemId} 的奖励池无效`);
      references.push({ kind: "randomBox", itemId, poolId: Number(raw), source });
    } else {
      const match = /^(\d+),(\d+)$/.exec(raw ?? "");
      assert.ok(match, `自选包 ${itemId} 的候选池或可选数量无效`);
      references.push({
        kind: "choiceBox",
        itemId,
        poolId: Number(match[1]),
        chooseCount: IdSchema.parse(Number(match[2])),
        source,
      });
    }
  }
  return references;
}

const catchRewards = z.object({
  rank_limit_fish: IdSchema.optional(),
  rank_limit_insect: IdSchema.optional(),
  rank_limit_beach: IdSchema.optional(),
  win_pool_id: IdSchema,
  lose_pool_id: IdSchema,
  draw_pool_id: IdSchema,
});
const treasureReward = z.object({ gift_box_item_id: IdSchema, gift_box_count: IdSchema });

function hangoutRewards(tables: Tables) {
  const references: PoolReference[] = [];
  const treasureGifts: RandomPoolRecords["treasureGifts"] = [];
  for (const row of tables.rows(roots.neighborHangouts)) {
    const type = tables.string(row, 1);
    if (
      type !== "NPC_HANGOUT_GAME_TYPE_CREATURE_CATCH" &&
      type !== "NPC_HANGOUT_GAME_TYPE_TREASURE"
    )
      continue;
    const gameId = tables.id(row);
    const source = fieldSource(row, [0, 1, 4]);
    const raw: unknown = JSON.parse(tables.string(row, 4) ?? "null");
    if (type === "NPC_HANGOUT_GAME_TYPE_TREASURE") {
      const gift = treasureReward.parse(raw);
      treasureGifts.push({
        gameId,
        itemId: gift.gift_box_item_id,
        quantity: gift.gift_box_count,
        source,
      });
      continue;
    }
    const rewards = catchRewards.parse(raw);
    const activities = (["fish", "insect", "beach"] as const).filter((key) =>
      Object.hasOwn(rewards, `rank_limit_${key}`),
    );
    assert.equal(activities.length, 1, `友邻小游戏 ${gameId} 的捕获类型不明确`);
    for (const outcome of ["win", "lose", "draw"] as const) {
      references.push({
        kind: "hangout",
        gameId,
        activity: activities[0],
        outcome,
        poolId: rewards[`${outcome}_pool_id`],
        source,
      });
    }
  }
  return { references, treasureGifts };
}

export function readPoolReferences(tables: Tables, plants: ReadonlySet<number>) {
  const { ecology, references } = readEcologyPools(tables);
  const hangouts = hangoutRewards(tables);
  return {
    ecology,
    references: [
      ...references,
      ...readResourcePoolReferences(tables),
      ...harvestReferences(tables, plants),
      ...sceneReferences(tables),
      ...boxReferences(tables),
      ...hangouts.references,
    ],
    treasureGifts: hangouts.treasureGifts,
  };
}

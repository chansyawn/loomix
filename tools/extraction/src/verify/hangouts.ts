import assert from "node:assert/strict";
import type { HangoutGame } from "@loomix/schema/catalog";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import type { RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import { verifyFieldSources } from "./evidence.ts";

// 玩法引用和池行已经独立回查冻结表。逐项核对发布结果，避免遗漏候选或混入开盒后的奖励。
export function verifyHangoutGames(
  games: readonly HangoutGame[],
  { references, pools, treasureGifts }: RandomPoolRecords,
  evidence: readonly FieldProvenance[],
) {
  const collection = "catalog.hangoutGames";
  const matches = references.filter((ref) => ref.kind === "hangout");
  const byId = new Map(games.map((game) => [game.id, game]));
  assert.equal(games.length, matches.length / 3 + treasureGifts.length, "友邻小游戏范围");
  for (const { gameId, activity, outcome, poolId, source } of matches) {
    const game = byId.get(gameId);
    assert.ok(game && game.activity === activity, `友邻小游戏 ${gameId} 的玩法`);
    const entries = pools.find((pool) => pool.id === poolId)!.entries;
    const expected = entries.map((entry) => {
      const {
        policy,
        itemId,
        quantity,
        weight,
        label: _label,
        source: _source,
        ...conditions
      } = entry;
      assert.ok(quantity && weight && Object.values(conditions).every((value) => value === null));
      if (policy !== 2) assert.deepEqual([policy, entries.length, weight], [1, 1, 10000]);
      return { itemId, quantity, weight };
    });
    assert.deepEqual(game[outcome], expected, `友邻小游戏 ${gameId} 的 ${outcome} 奖励`);
    verifyFieldSources(evidence, collection, gameId, "activity", [source]);
    verifyFieldSources(evidence, collection, gameId, outcome, [
      source,
      ...entries.map((entry) => entry.source),
    ]);
  }
  for (const { gameId, itemId, quantity, source } of treasureGifts) {
    assert.deepEqual(byId.get(gameId), {
      id: gameId,
      activity: "treasure",
      reward: { itemId, quantity },
    });
    verifyFieldSources(evidence, collection, gameId, "activity", [source]);
    verifyFieldSources(evidence, collection, gameId, "reward", [source]);
  }
}

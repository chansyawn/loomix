import assert from "node:assert/strict";
import type { CatchOutcome, HangoutGame } from "@loomix/schema/catalog";
import { groupBy } from "../../../workflow/group-by.ts";
import type { EvidenceSource, FieldProvenance } from "../../evidence/domain-schema.ts";
import type { RandomPool, RandomPoolRecords } from "../random-pools/model.ts";
import { readWeightedRewards } from "../random-pools/rewards.ts";

export function readHangoutGames(
  pools: ReadonlyMap<number, RandomPool>,
  { references, treasureGifts }: Pick<RandomPoolRecords, "references" | "treasureGifts">,
) {
  const games: HangoutGame[] = [];
  const proofs: FieldProvenance[] = [];
  const acquisitions: { itemId: number; evidence: EvidenceSource[] }[] = [];
  function record(id: number, fieldPath: string, sources: EvidenceSource[]) {
    proofs.push({
      entity: { collection: "catalog.hangoutGames", id },
      fieldPath,
      status: "confirmed",
      sources,
      ruleId: "client.hangout.rewards",
      reasonCode: null,
    });
  }
  const matches = references.filter((ref) => ref.kind === "hangout");
  for (const [id, refs] of groupBy(matches, (ref) => ref.gameId)) {
    const { activity, source } = refs[0];
    assert.ok(
      refs.length === 3 && refs.every((ref) => ref.activity === activity),
      `比赛配置冲突 ${id}`,
    );
    record(id, "activity", [source]);
    function rewards(outcome: CatchOutcome) {
      const ref = refs.find((entry) => entry.outcome === outcome);
      const pool = ref && pools.get(ref.poolId);
      assert.ok(ref && pool?.entries.length, `友邻小游戏 ${id} 缺少 ${outcome} 奖励池`);
      const candidates = readWeightedRewards(pool, "友邻小游戏");
      record(id, outcome, [ref.source, ...pool.entries.map((entry) => entry.source)]);
      for (const entry of pool.entries)
        acquisitions.push({ itemId: entry.itemId, evidence: [ref.source, entry.source] });
      return candidates;
    }
    games.push({ id, activity, win: rewards("win"), draw: rewards("draw"), lose: rewards("lose") });
  }
  for (const { gameId: id, itemId, quantity, source } of treasureGifts) {
    games.push({ id, activity: "treasure", reward: { itemId, quantity } });
    record(id, "activity", [source]);
    record(id, "reward", [source]);
    acquisitions.push({ itemId, evidence: [source] });
  }
  return { games, proofs, acquisitions };
}

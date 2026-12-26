import assert from "node:assert/strict";
import type { DiggingTrigger } from "@loomix/schema/catalog";
import { IdSchema } from "@loomix/schema/common";
import { z } from "zod";
import { profile } from "../../../profile.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource, textSource } from "../../evidence/table.ts";
import type { readFixedConfig } from "../decode/config-assets.ts";
import { hashTextKey, type Tables } from "../decode/tables.ts";

const { gathering } = profile;

export interface DiggingRule {
  ruleId: number;
  poolId: number;
  trigger: DiggingTrigger;
  sources: EvidenceSource[];
}

// 只接受单一的正向等级条件，新增条件需要重新解释解锁时机。
const treeCondition = z.strictObject({
  childList: z.strictObject({
    nodeList: z
      .strictObject({
        leaf: z.strictObject({
          planetTreeUpgradeToLevel: z.strictObject({ levelId: IdSchema }),
        }),
      })
      .array()
      .length(1),
  }),
});
const partyTask = z.object({
  name_l10n: z.object({ textId: z.literal(gathering.meteorShowerTaskName) }),
  finishConditionTrackingTree: z.object({
    lstTrackingDes: z.tuple([
      z.object({
        conditionDes_l10n: z.object({ textId: z.string().min(1) }),
        trackinginfo: z.object({ npcInfos: z.tuple([z.object({ npcId: IdSchema })]) }),
      }),
    ]),
  }),
  taskeffects: z.object({ $type: z.string() }).passthrough().array(),
});
const replacePit = z.object({ ecologyId: IdSchema, randomPoolId: IdSchema });

function regularRule(tables: Tables): DiggingRule {
  const states = tables
    .rows(gathering.openStates)
    .filter((row) => tables.string(row, 4) === "OPEN_STATE_MAIN_SCENE_BURIED_PIT");
  assert.equal(states.length, 1, "主星土包开启条件需复核");
  const state = states[0];
  assert.equal(tables.string(state, 3), "OPEN_STATE_ACT_OPEN_TARGET_STATE");
  const { childList } = treeCondition.parse(JSON.parse(tables.string(state, 1) ?? "null"));
  const level = childList.nodeList[0].leaf.planetTreeUpgradeToLevel.levelId;
  const settings = tables.byId(gathering.planetSettings);
  const base = settings.get(30);
  const variants = settings.get(119);
  assert.ok(base && variants, "缺少主星土包配置");
  const match = /^(\d+,\d+),(\d+),(\d+),(\d+)$/.exec(tables.string(base, 2) ?? "");
  assert.ok(match, "主星土包配置格式需复核");
  const [, items, pool, count, rule] = match;
  assert.equal(
    tables.string(variants, 2),
    `${items},1:${pool};2:${pool},${count},${rule}`,
    "土包变体与常规规则不一致",
  );
  return {
    ruleId: IdSchema.parse(Number(rule)),
    poolId: IdSchema.parse(Number(pool)),
    trigger: { kind: "lucaTreeLevel", level },
    sources: [
      fieldSource(state, [0, 1, 3, 4]),
      fieldSource(base, [0, 2]),
      fieldSource(variants, [0, 2]),
    ],
  };
}

function partyRule(tables: Tables, asset: ReturnType<typeof readFixedConfig>): DiggingRule {
  const { taskeffects, name_l10n, finishConditionTrackingTree } = partyTask.parse(asset.data);
  const [target] = finishConditionTrackingTree.lstTrackingDes;
  const npc = tables.byId(profile.roots.neighborsNpc).get(target.trackinginfo.npcInfos[0].npcId);
  assert.ok(npc && tables.text(npc, 1) === "莫白", "结束流星雨聚会的交谈对象需复核");
  const effects = taskeffects.filter(
    (entry) =>
      entry.$type === "miHoYo.HYG.HYGProtoTool.ReplaceBuriedPitSpawnerToday, Assembly-CSharp",
  );
  assert.equal(effects.length, 1, "流星雨聚会当天的土包替换效果需复核");
  const { ecologyId, randomPoolId } = replacePit.parse(effects[0]);
  // 露卡树等级只定位流星雨剧情，实际切换土包的是结束聚会的任务效果。
  const unlock = tables.byId(gathering.planetTreeUnlocks).get(1023);
  assert.ok(unlock && tables.text(unlock, 3) === "流星雨景观", "露卡树流星雨节点需复核");
  const unlockId = String(tables.id(unlock));
  const levels = tables
    .rows(gathering.planetTreeLevels)
    .filter((row) => tables.string(row, 4) === unlockId && tables.string(row, 5) === unlockId);
  assert.equal(levels.length, 1, "流星雨对应的露卡树等级需复核");
  return {
    ruleId: ecologyId,
    poolId: randomPoolId,
    trigger: { kind: "meteorShowerPartyEnd", storyLevel: tables.id(levels[0]) },
    sources: [
      fieldSource(levels[0], [0, 4, 5]),
      fieldSource(unlock, [0, 3]),
      fieldSource(npc, [0, 1]),
      textSource(tables, hashTextKey(name_l10n.textId), "观星露营地的流星雨聚会"),
      textSource(tables, hashTextKey(target.conditionDes_l10n.textId), "找莫白结束聚会"),
      { ...asset.source, pointer: "/name_l10n/textId" },
      { ...asset.source, pointer: "/finishConditionTrackingTree/lstTrackingDes/0" },
      { ...asset.source, pointer: `/taskeffects/${taskeffects.indexOf(effects[0])}` },
    ],
  };
}

export function readDiggingRules(tables: Tables, party: ReturnType<typeof readFixedConfig>) {
  return [regularRule(tables), partyRule(tables, party)];
}

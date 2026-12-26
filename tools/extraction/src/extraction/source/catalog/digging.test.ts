import { expect, test } from "vite-plus/test";
import { verifyDiggingRules } from "../../../verify/gathering.ts";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { readDiggingRules } from "./digging.ts";

test("常规土包取开启等级，聚会土包由当天替换效果指定规则和池，增加解锁条件时要求复核", ({
  onTestFinished,
}) => {
  const level = { leaf: { planetTreeUpgradeToLevel: { levelId: 9 } } };
  const fixture = (nodes: unknown[]) => {
    const { input, cleanup } = createFixture({
      44: [[1007, { text: "莫白" }]],
      525: [
        [
          1,
          JSON.stringify({ childList: { nodeList: nodes } }),
          null,
          "OPEN_STATE_ACT_OPEN_TARGET_STATE",
          "OPEN_STATE_MAIN_SCENE_BURIED_PIT",
        ],
      ],
      558: [
        [30, null, "10201,10202,1111,4,19"],
        [119, null, "10201,10202,1:1111;2:1111,4,19"],
      ],
      553: [
        [9, null, null, null, "1009", "1009"],
        [23, null, null, null, "1023", "1023"],
      ],
      554: [
        [1009, null, null, { text: "地形：土包" }],
        [1023, null, null, { text: "流星雨景观" }],
      ],
    });
    onTestFinished(cleanup);
    input.tables.textmap[280743404] = {
      nameZh: "观星露营地的流星雨聚会",
      nameEn: null,
      index: 0,
      rowOffset: 10,
    };
    input.tables.textmap[1222421900] = {
      nameZh: "想休息时，找莫白结束聚会",
      nameEn: null,
      index: 1,
      rowOffset: 11,
    };
    return input.tables;
  };
  const target = {
    conditionDes_l10n: {
      textId: "quest_chapter_8_task_8024_step_0_finish_condition_tracking_des_0_conditionDes",
    },
    trackinginfo: { npcInfos: [{ npcId: 1007 }] },
  };
  const task = {
    id: 8024,
    name_l10n: { textId: "quest_chapter_8_task_8024_step_0_name" },
    finishConditionTrackingTree: { lstTrackingDes: [target] },
    taskeffects: [
      { $type: "OtherEffect" },
      {
        $type: "miHoYo.HYG.HYGProtoTool.ReplaceBuriedPitSpawnerToday, Assembly-CSharp",
        ecologyId: 22,
        randomPoolId: 1153,
      },
    ],
  };
  const asset = {
    data: task,
    source: {
      kind: "assetJson" as const,
      file: "task.json",
      source: "config.blk",
      pathId: "1",
      sha256: "a".repeat(64),
    },
  };
  const tables = fixture([level]);
  const rules = readDiggingRules(tables, asset);
  verifyDiggingRules(rules, tables, asset);
  expect(rules).toMatchObject([
    { ruleId: 19, poolId: 1111, trigger: { kind: "lucaTreeLevel", level: 9 } },
    { ruleId: 22, poolId: 1153, trigger: { kind: "meteorShowerPartyEnd", storyLevel: 23 } },
  ]);
  expect(rules[1].sources).toContainEqual({ ...asset.source, pointer: "/taskeffects/1" });
  expect(rules[1].sources).toContainEqual({
    ...asset.source,
    pointer: "/finishConditionTrackingTree/lstTrackingDes/0",
  });
  const wrongLevel = fixture([{ leaf: { planetTreeUpgradeToLevel: { levelId: 23 } } }]);
  expect(() =>
    verifyDiggingRules(readDiggingRules(wrongLevel, asset), wrongLevel, asset),
  ).toThrow();
  const swapped = rules.map((rule) => ({ ...rule, poolId: rules[0].poolId }));
  expect(() => verifyDiggingRules(swapped, tables, asset)).toThrow("结束聚会当天");
  const extra = fixture([level, { leaf: { other: true } }]);
  expect(() => readDiggingRules(extra, asset)).toThrow();
  target.trackinginfo.npcInfos[0].npcId = 1008;
  expect(() => readDiggingRules(tables, asset)).toThrow("交谈对象");
  target.trackinginfo.npcInfos[0].npcId = 1007;
  const changed = fixture([level]);
  changed.textmap[1222421900].nameZh = "找莫白开始聚会";
  expect(() => readDiggingRules(changed, asset)).toThrow("Unrecognized client text");
  task.taskeffects.pop();
  expect(() => readDiggingRules(tables, asset)).toThrow("土包替换效果");
});

import { expect, test } from "vite-plus/test";
import { material, plant } from "../../../../../../packages/schema/tests/fixture.ts";
import { verifyRandomPools } from "../../../verify/random-pools.ts";
import { createFixture, type FixtureRows } from "../neighbors/fixtures/tables.ts";
import type { Tables } from "../decode/tables.ts";
import { randomPoolRecordsSchema, type RandomPoolRecords } from "./model.ts";
import { readPoolIndex, readRandomPoolRecords } from "./read.ts";

function fixtureRows(): FixtureRows {
  const rule: FixtureRows[number][number] = Array(25).fill(null);
  rule[0] = 1;
  rule[2] = "ECOLOGY_SOURCE_DEFAULT";
  rule[3] = "ECOLOGY_ACTION_SPAWN";
  rule[4] = "ID_TYPE_FISH";
  rule[8] = "4011,0";
  rule[9] = "RAIN";
  rule[21] = "Spring";
  const pit = [...rule];
  pit[0] = 2;
  pit[4] = "ID_TYPE_PROP_PIT";
  pit[24] = "101";
  return {
    327: [10, 11, 12, 13, 14, 15, 16, 17].map((id) => [id, { text: `物品${id}` }]),
    575: [
      [100, 2, 10, null, 1, 30, 1, 2, null, "候选", null, 35, 1, null, 1, 5],
      [101, 1, 14, null, 1, 10000],
      [100, 2, 10, null, 2, 70],
      [102, 3, 12, null, 1, 100],
      [102, 3, 15, null, 1, 100],
      [103, null, 11, null, 1, null],
      [104, 2, 17, null, 1, 10],
    ],
    200: [rule, pit],
    201: [
      [30, 1, 100, 101],
      [30, 2, 101, 100],
    ],
    202: [
      [1, 30, 1000],
      [1, 30, 1003],
    ],
    139: [[1, 35, 103]],
    668: [[7, 1, null, "矿石:102,河鱼:100,河鱼黑夜:100"]],
    722: [
      [13, 15, null, null, null, 101],
      [18, null, null, null, null, 999],
    ],
    192: [[12, null, null, null, 101], [12]],
    573: [[16, null, 11, "101"]],
    343: [
      [14, "ITEM_USE_EFFECT_OPEN_RANDOM_BOX", "102"],
      [15, "ITEM_USE_EFFECT_OPEN_N_CHOOSE_K_BOX", "102,1"],
      [16, "ITEM_USE_EFFECT_OTHER", "104"],
    ],
    459: [
      [
        1,
        "NPC_HANGOUT_GAME_TYPE_CREATURE_CATCH",
        null,
        null,
        '{"rank_limit_fish":3,"win_pool_id":101,"lose_pool_id":100,"draw_pool_id":103}',
      ],
      [
        2,
        "NPC_HANGOUT_GAME_TYPE_TREASURE",
        null,
        null,
        '{"gift_box_item_id":14,"gift_box_count":1}',
      ],
      [3, "NPC_HANGOUT_GAME_TYPE_RANDOM_GIFT", null, null, "104"],
    ],
  };
}

const conditions = {
  tracker(id: number) {
    if (id !== 35) return;
    return {
      condition: { chefLevelGreaterOrEqual: { level: 3 } },
      source: {
        kind: "assetJson" as const,
        file: "tracker.json",
        source: "config.blk",
        pathId: "1",
        pointer: "/35/conditionjson",
        sha256: "a".repeat(64),
      },
    };
  },
};
const creature = (id: number) => ({
  ...material(id),
  kind: "creature" as const,
  scientificName: null,
  region: null,
  habitat: null,
  activeSeasons: null,
  activeTimes: null,
  activeWeather: null,
  size: null,
});
const catalog = { items: [plant(13), creature(10), creature(11)] };

function read(tables: Tables) {
  return readRandomPoolRecords(
    { tables, randomPools: readPoolIndex(tables), main: tables.byId(327) },
    new Set([13]),
    conditions,
  );
}

test("保留未引用池、原始候选顺序及未知字段，引用按具体玩法和操作追溯", ({ onTestFinished }) => {
  const fixture = createFixture(fixtureRows());
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const records = randomPoolRecordsSchema.parse(read(tables));
  verifyRandomPools(records, tables, catalog, conditions);
  expect(records.pools.map(({ id }) => id)).toEqual([100, 101, 102, 103, 104]);
  expect(records.pools[0].entries).toMatchObject([
    { itemId: 10, quantity: 1, weight: 30, trackerId: 35, tier: 1, limitCode: 5 },
    { itemId: 10, quantity: 2, weight: 70, trackerId: null },
  ]);
  expect(records.pools[3].entries[0]).toMatchObject({ policy: null, weight: null });
  expect(records.trackers).toEqual([{ id: 35, ...conditions.tracker(35) }]);
  expect(records.ecology.rules[0]).toMatchObject({ weather: "RAIN", season: "Spring" });
  expect(records.ecology.mappings.map((row) => row.selector)).toEqual([1000, 1003]);
  expect(records.references.filter((ref) => ref.kind === "ecology")).toMatchObject([
    { variant: 1, poolField: 2, poolId: 100 },
    { variant: 1, poolField: 3, poolId: 101 },
    { variant: 2, poolField: 2, poolId: 101 },
    { variant: 2, poolField: 3, poolId: 100 },
  ]);
  expect(records.references.filter((ref) => ref.poolId === 102)).toMatchObject([
    { kind: "starsea", profileId: 7, label: "矿石" },
    { kind: "randomBox", itemId: 14 },
    { kind: "choiceBox", itemId: 15, chooseCount: 1 },
  ]);
  expect(records.references.some((ref) => ref.poolId === 104)).toBe(false);
  expect(records.treasureGifts).toMatchObject([{ gameId: 2, itemId: 14, quantity: 1 }]);
  expect(() =>
    verifyRandomPools(records, tables, { items: [plant(13), creature(17)] }, conditions),
  ).toThrow("图鉴生物缺少");
});

test("冻结来源校验能识别同物品漏行、条件篡改、选池错误和奖励语义变化", ({ onTestFinished }) => {
  const fixture = createFixture(fixtureRows());
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const records = read(tables);
  const reject = (change: (copy: RandomPoolRecords) => void, reason: string) => {
    const copy = structuredClone(records);
    change(copy);
    expect(() => verifyRandomPools(copy, tables, catalog, conditions)).toThrow(reason);
  };
  reject((copy) => copy.pools[0].entries.pop(), "缺少候选行");
  reject((copy) => {
    copy.pools[0].entries[0].tier = 2;
  }, "原始字段");
  reject((copy) => {
    copy.trackers[0].condition = {};
  }, "追踪器");
  reject((copy) => {
    copy.ecology.mappings[0].selector = 1;
  }, "选择配置");
  reject((copy) => {
    copy.references.find((ref) => ref.kind === "starsea")!.label = "河鱼";
  }, "星海资源");
  reject((copy) => {
    copy.references.find((ref) => ref.kind === "choiceBox")!.chooseCount = 2;
  }, "可选数量");
  reject((copy) => {
    copy.references.find((ref) => ref.kind === "hangout")!.poolId = 103;
  }, "胜负平");
});

test("提取拒绝缺失的引用目标和无效的开盒参数", ({ onTestFinished }) => {
  const reject = (change: (rows: FixtureRows) => void, reason: string) => {
    const rows = fixtureRows();
    change(rows);
    const fixture = createFixture(rows);
    onTestFinished(fixture.cleanup);
    expect(() => read(fixture.input.tables)).toThrow(reason);
  };
  reject((rows) => {
    rows[575][0][2] = 999;
  }, "候选物品");
  reject((rows) => {
    rows[575][0][11] = 999;
  }, "追踪器");
  reject((rows) => {
    rows[202][0][1] = 999;
  }, "缺少选择配置");
  reject((rows) => {
    rows[668][0][3] = "矿石:999";
  }, "缺失的随机池");
  reject((rows) => {
    rows[343][0][2] = "102,1";
  }, "随机礼盒");
  reject((rows) => {
    rows[343][1][2] = "102,3";
  }, "可选数量超出候选范围");
});

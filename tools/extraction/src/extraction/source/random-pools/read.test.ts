import { expect, test } from "vite-plus/test";
import { material, plant } from "../../../../../../packages/schema/tests/fixture.ts";
import { verifyRandomPools } from "../../../verify/random-pools.ts";
import { readGathering } from "../catalog/gathering.ts";
import type { DiggingRule } from "../catalog/digging.ts";
import { verifyGathering } from "../../../verify/gathering.ts";
import { verifyHangoutGames } from "../../../verify/hangouts.ts";
import { readHangoutGames } from "../catalog/hangouts.ts";
import { createFixture, type FixtureRows } from "../neighbors/fixtures/tables.ts";
import type { Tables } from "../decode/tables.ts";
import { readGiftBoxes } from "../catalog/gift-boxes.ts";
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
      [13, 15, null, null, null, 101, 3],
      [18, null, null, null, null, 999],
    ],
    192: [[12, null, null, null, 101, 5], [12]],
    334: [[12, null, null, null, null, null, null, null, null, null, 5]],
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

test("只正式收录有来源的随机礼盒，完整保留奖励及送出、收到和上游礼盒的方向", ({
  onTestFinished,
}) => {
  const rows = fixtureRows();
  rows[327] = [
    [10],
    [11],
    [12],
    [13],
    [14, null, 37],
    [15, null, 87],
    [16, null, 6, null, null, null, "可开启礼物"],
    [17, null, 37],
    [18, null, 6, null, null, null, "可赠送礼物"],
  ];
  rows[285] = [[18, 16]];
  rows[343] = [
    [14, "ITEM_USE_EFFECT_OPEN_RANDOM_BOX", "105"],
    [15, "ITEM_USE_EFFECT_OPEN_N_CHOOSE_K_BOX", "105,1"],
    [16, "ITEM_USE_EFFECT_OPEN_RANDOM_BOX", "105"],
    [17, "ITEM_USE_EFFECT_OPEN_RANDOM_BOX", "101"],
  ];
  rows[575].push([105, 2, 10, null, 2, 20], [105, 2, 11, null, 1, 40]);
  rows[459][0][4] = '{"rank_limit_fish":3,"win_pool_id":101,"lose_pool_id":105,"draw_pool_id":105}';
  const fixture = createFixture(rows);
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const randomPools = readPoolIndex(tables);
  const context = { tables, main: tables.byId(327), randomPools };
  const links = read(tables);
  const purchases = {
    data: { shops: [], purchaseOffers: [] },
    proofs: [],
    diagnostics: { rows: [], entrances: [] },
  };
  const hangouts = readHangoutGames(randomPools, links);
  const project = (ids = [10, 11]) =>
    readGiftBoxes(context, links.references, hangouts.acquisitions, purchases, new Set(ids));
  const boxes = project();
  expect([...boxes.keys()]).toEqual([14, 16]);
  expect(boxes.get(14)?.giftBox).toEqual({
    kind: "random",
    rewards: [
      { itemId: 10, quantity: 2, weight: 20 },
      { itemId: 11, quantity: 1, weight: 40 },
    ],
    sources: [{ kind: "otherBox", itemId: 17 }],
  });
  expect(boxes.get(16)?.giftBox.sources).toEqual([{ kind: "visitorGift", itemId: 18 }]);
  expect(() => project([10])).toThrow("候选 11");
  const entries = randomPools.get(105)!.entries;
  const original = entries[1];
  for (const change of [
    { trackerId: 35 },
    { field14: 1 },
    { itemId: 10 },
    { weight: null },
    { policy: 1 },
  ]) {
    entries[1] = { ...original, ...change };
    expect(() => project()).toThrow("礼盒池 105");
  }
});

function read(tables: Tables) {
  return readRandomPoolRecords(
    { tables, randomPools: readPoolIndex(tables), main: tables.byId(327) },
    new Set([13]),
    conditions,
  );
}

test("采集只认有生成来源的矿点，按土包规则分组，附加条件影响整个奖励组", ({ onTestFinished }) => {
  const rows = fixtureRows();
  rows[327][2][2] = 15;
  rows[192] = [
    [12, null, null, null, 100, 5],
    [11, null, null, null, 101, 1],
  ];
  rows[722][0][5] = 104;
  rows[200][1][2] = "ECOLOGY_SOURCE_MAIN_LAND_BURIED_PIT";
  rows[200][1][24] = "105";
  rows[575].push([105, 2, 11, null, 2, 5], [105, 2, 11, null, 1, 15], [105, 2, 11, null, 2, 80]);
  const fixture = createFixture(rows);
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const records = read(tables);
  const randomPools = readPoolIndex(tables);
  const rules: DiggingRule[] = [
    {
      ruleId: 2,
      poolId: 105,
      trigger: { kind: "lucaTreeLevel", level: 9 },
      sources: [],
    },
  ];
  const project = () =>
    readGathering({ tables, main: tables.byId(327), randomPools }, records, rules);
  const { groups, proofs } = project();
  expect(groups).toEqual([
    {
      id: "digging:2",
      activity: "digging",
      ruleId: 2,
      trigger: { kind: "lucaTreeLevel", level: 9 },
      rewards: [
        { itemId: 11, quantity: 2, weight: 85 },
        { itemId: 11, quantity: 1, weight: 15 },
      ],
    },
    {
      id: "felling:13",
      activity: "felling",
      itemId: 13,
      gatherCount: 3,
      rewards: [{ itemId: 17, quantity: 1, weight: 10 }],
    },
    {
      id: "mining:12",
      activity: "mining",
      itemId: 12,
      gatherCount: 5,
      rewards: [
        { itemId: 10, quantity: 1, weight: null },
        { itemId: 10, quantity: 2, weight: null },
      ],
    },
  ]);
  verifyGathering(groups, records, proofs, tables, rules);
  expect(() => verifyGathering(groups, records, proofs.slice(1), tables, rules)).toThrow(
    "field provenance",
  );
  groups[2].rewards[0].weight = 1;
  expect(() => verifyGathering(groups, records, proofs, tables, rules)).toThrow();
  groups[2].rewards[0].weight = null;
  rules[0].poolId = 104;
  expect(project).toThrow("土包规则");
  rules[0].poolId = 105;
  groups[0].rewards[0].weight = 5;
  expect(() => verifyGathering(groups, records, proofs, tables, rules)).toThrow();
  randomPools.get(104)!.entries[0].policy = 1;
  expect(project).toThrow("采集池 104");
});

test("同树果实可同时出现在伐木池，保留每种数量与非千分制的整组来源", ({ onTestFinished }) => {
  const rows = fixtureRows();
  rows[722][0][5] = 106;
  rows[192] = [];
  rows[575].push([106, 2, 15, null, 1, 630], [106, 2, 15, null, 2, 270], [106, 2, 15, null, 2, 25]);
  const fixture = createFixture(rows);
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const records = read(tables);
  const { groups, proofs } = readGathering(
    { tables, main: tables.byId(327), randomPools: readPoolIndex(tables) },
    records,
    [],
  );
  expect(groups).toEqual([
    {
      id: "felling:13",
      activity: "felling",
      itemId: 13,
      gatherCount: 3,
      rewards: [
        { itemId: 15, quantity: 1, weight: 630 },
        { itemId: 15, quantity: 2, weight: 295 },
      ],
    },
  ]);
  verifyGathering(groups, records, proofs, tables, []);
  expect(
    proofs[0].sources.filter((source) => source.kind === "table" && source.table === 575),
  ).toHaveLength(3);
  proofs[0].sources.pop();
  expect(() => verifyGathering(groups, records, proofs, tables, [])).toThrow(/provenance sources/);
  groups[0].rewards.pop();
  expect(() => verifyGathering(groups, records, proofs, tables, [])).toThrow(/采集奖励不完整/);
});

function markedGatheringRows() {
  const rows = fixtureRows();
  rows[327][0][2] = 8;
  rows[327][1][2] = 8;
  rows[327][2][2] = 15;
  rows[327][7][2] = 19;
  rows[336] = [[1, 2, 2]];
  rows[192][0][4] = 105;
  rows[722][0][5] = 106;
  rows[575].push(
    [105, 2, 10, null, 1, 75],
    [105, 2, 11, null, 1, 25, 1],
    [106, 2, 10, null, 1, 630],
    [106, 2, 17, null, 1, 19, null, null, null, null, null, null, null, null, null, 1],
  );
  return rows;
}

test("砍树限制参数变化时需重新确认周期和数量", ({ onTestFinished }) => {
  for (const config of [
    [1, 1, 2],
    [1, 2, 3],
  ]) {
    const fixture = createFixture({ ...markedGatheringRows(), 336: [config] });
    onTestFinished(fixture.cleanup);
    const { tables } = fixture.input;
    const context = { tables, main: tables.byId(327), randomPools: readPoolIndex(tables) };
    expect(() => readGathering(context, read(tables), [])).toThrow("限制需复核");
  }
});

test("仅在对应奖励保留特殊掉落或创想卡限额，独立校验原始行和次数", ({ onTestFinished }) => {
  const rows = markedGatheringRows();
  const fixture = createFixture(rows);
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const records = read(tables);
  const randomPools = readPoolIndex(tables);
  const project = () => readGathering({ tables, main: tables.byId(327), randomPools }, records, []);
  const { groups, proofs } = project();
  const verify = () => verifyGathering(groups, records, proofs, tables, []);
  verify();
  expect(groups).toMatchObject([
    {
      gatherCount: 3,
      rewards: [{ weight: 630 }, { weight: 19, dailyDropLimit: { groupId: 1, count: 2 } }],
    },
    {
      gatherCount: 5,
      rewards: [{ weight: 75 }, { weight: 25, specialDrop: true }],
    },
  ]);
  const mine = groups[1];
  if (mine.activity !== "mining") throw new Error("缺少敲矿组");
  mine.gatherCount = 1;
  expect(verify).toThrow("常规采集次数");
  mine.gatherCount = 5;
  delete mine.rewards[1].specialDrop;
  expect(verify).toThrow("特殊掉落不符");
  mine.rewards[1].specialDrop = true;
  mine.rewards[0].specialDrop = true;
  expect(verify).toThrow("特殊掉落不符");
  delete mine.rewards[0].specialDrop;
  const tree = groups[0];
  if (tree.activity !== "felling") throw new Error("缺少砍树组");
  const cardReward = tree.rewards[1];
  cardReward.dailyDropLimit = { groupId: 2, count: 2 };
  expect(verify).toThrow("每日掉落限制不符");
  cardReward.dailyDropLimit = { groupId: 1, count: 3 };
  expect(verify).toThrow("每日掉落限制不符");
  delete cardReward.dailyDropLimit;
  expect(verify).toThrow("每日掉落限制不符");
  cardReward.dailyDropLimit = { groupId: 1, count: 2 };
  verify();
  const card = randomPools.get(106)!.entries[1];
  const ore = randomPools.get(105)!.entries[1];
  randomPools.get(106)!.entries[1] = { ...card, limitCode: null };
  expect(project().groups[0].rewards[1]).toEqual({ itemId: 17, quantity: 1, weight: 19 });
  for (const change of [{ limitCode: 5 }, { trackerId: 35 }, { itemId: 11 }, { field6: 1 }]) {
    randomPools.get(106)!.entries[1] = { ...card, ...change };
    const tree = project().groups[0];
    expect(tree.rewards[1]).not.toHaveProperty("dailyDropLimit");
    expect(tree.rewards.map((reward) => reward.weight)).toEqual([null, null]);
  }
  for (const change of [{ field6: 2 }, { field7: 1 }, { limitCode: 1 }]) {
    randomPools.get(105)!.entries[1] = { ...ore, ...change };
    const updated = project().groups[1];
    expect(updated.rewards[1]).not.toHaveProperty("specialDrop");
    expect(updated.rewards.map(({ weight }) => weight)).toEqual([null, null]);
  }
  const minerals = randomPools.get(105)!.entries;
  minerals[1] = ore;
  minerals.push({ ...ore, weight: 5 });
  expect(project().groups[1].rewards[1]).toEqual({
    itemId: 11,
    quantity: 1,
    weight: 30,
    specialDrop: true,
  });
  minerals.push({ ...ore, field6: null });
  expect(project).toThrow("存在不同掉落条件");
});

test("按比赛结果完整提取奖励，挖宝直接交付，拒绝附加条件和非必得的独立判定", ({
  onTestFinished,
}) => {
  const rows = fixtureRows();
  rows[575].push([105, 2, 11, null, 3, 30], [105, 2, 12, null, 2, 70]);
  rows[459][0][4] = '{"rank_limit_fish":3,"win_pool_id":101,"lose_pool_id":105,"draw_pool_id":104}';
  const fixture = createFixture(rows);
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const pools = readPoolIndex(tables);
  const links = read(tables);
  const project = () => readHangoutGames(pools, links);
  const { games, proofs } = project();
  expect(games).toEqual([
    {
      id: 1,
      activity: "fish",
      win: [{ itemId: 14, quantity: 1, weight: 10000 }],
      draw: [{ itemId: 17, quantity: 1, weight: 10 }],
      lose: [
        { itemId: 11, quantity: 3, weight: 30 },
        { itemId: 12, quantity: 2, weight: 70 },
      ],
    },
    { id: 2, activity: "treasure", reward: { itemId: 14, quantity: 1 } },
  ]);
  verifyHangoutGames(games, links, proofs);
  expect(() => verifyHangoutGames(games, links, proofs.slice(1))).toThrow("field provenance");
  const match = games[0];
  if (match.activity !== "fish") throw new Error("缺少钓鱼比赛");
  match.lose.pop();
  expect(() => verifyHangoutGames(games, links, proofs)).toThrow("lose");
  const entries = pools.get(105)!.entries;
  const original = entries[0];
  for (const change of [
    { policy: 1 },
    { trackerId: 35 },
    { quantity: null },
    { itemId: 12 },
    { weight: 0 },
  ]) {
    entries[0] = { ...original, ...change };
    expect(project).toThrow("友邻小游戏池 105");
  }
  entries[0] = original;
  pools.get(101)!.entries[0].weight = 5000;
  expect(project).toThrow("友邻小游戏池 101");
});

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
    copy.references.find((ref) => ref.kind === "felling")!.gatherCount = 10;
  }, "采集产物引用");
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

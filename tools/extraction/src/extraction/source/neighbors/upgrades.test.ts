import { expect, test } from "vite-plus/test";
import { readAbilities } from "./abilities.ts";
import { createFixture } from "./fixtures/tables.ts";
import type { FixtureRows } from "./fixtures/tables.ts";
import type { NeighborEvidence } from "./types.ts";
import { readUpgrades } from "./upgrades.ts";

const condition = (...leaves: object[]) =>
  JSON.stringify({ childList: { nodeList: leaves.map((leaf) => ({ leaf })) } });
const task = (id: number) => condition({ taskStage: { taskId: id } });
const title = { text: "《约定》" };

test("双路线按友邻辨认主星和星屿，调换源行仍生成相同的升级和依据", ({ onTestFinished }) => {
  const fixture = createFixture({
    442: [
      [1009, 2, 2, task(2010003), null, null, title],
      [1013, 2, 1, task(2009006), null, null, title],
      [1009, 2, 1, task(10077), null, null, title],
      [1013, 2, 2, task(12017), null, null, title],
      [1010, 1, null, task(4266)],
    ],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  for (const [id, home, islet] of [
    [1009, 10077, 2010003],
    [1013, 12017, 2009006],
  ] as const) {
    const records: NeighborEvidence[] = [];
    const upgrades = readUpgrades(tables, id, [], records);
    expect(upgrades).toEqual([
      {
        targetLevel: 3,
        memoTitle: "《约定》",
        routes: [
          { route: "homePlanet", kind: "completeTask", taskId: home },
          { route: "islet", kind: "completeTask", taskId: islet },
        ],
      },
    ]);
    tables.rows(442).reverse();
    const reversed: NeighborEvidence[] = [];
    expect(readUpgrades(tables, id, [], reversed)).toEqual(upgrades);
    expect(reversed).toEqual(records);
  }
  expect(readUpgrades(tables, 1010, [], [])).toEqual([
    {
      targetLevel: 2,
      memoTitle: null,
      routes: [{ route: "default", kind: "completeTask", taskId: 4266 }],
    },
  ]);
});

test("拒绝重复路线、多条件、未知条件和指向其他友邻的再会", ({ onTestFinished }) => {
  const valid = [1010, 1, null, task(4266)];
  const invalid: FixtureRows[number][] = [
    [valid, valid],
    [[1010, 1, null, condition({ taskStage: { taskId: 4266 } }, { taskStage: { taskId: 2 } })]],
    [[1010, 1, null, condition({ unseen: 1 })]],
    [
      [
        1010,
        1,
        null,
        condition({
          thresh: 1,
          npcStateCount: {
            npcCfgIdList: [1009],
            watchingNpcStateList: ["NPC_STATE_IS_FINISH_SECOND_ENCOUNTER"],
          },
        }),
      ],
    ],
  ];
  for (const rows of invalid) {
    const fixture = createFixture({ 442: rows });
    onTestFinished(fixture.cleanup);
    expect(() => readUpgrades(fixture.input.tables, 1010, [], [])).toThrow();
  }
});

test("个人章节标题须同时符合目标等级的长短文本", ({ onTestFinished }) => {
  const fixture = createFixture({ 442: [[1019, 2, null, task(2048004), null, 100, 200]] });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  for (const [key, text] of [
    [200, "《起点》"],
    [201, "《重逢》"],
    [101, "完成《重逢》后可升级"],
  ] as const)
    tables.textmap[key] = { index: key, nameZh: text, nameEn: null, rowOffset: key };
  const entries = [{ npcId: 1019, targetLevel: 4, sources: [] }];
  expect(readUpgrades(tables, 1019, entries, [])[1]).toEqual({
    targetLevel: 4,
    memoTitle: "《重逢》",
    routes: [{ route: "default", kind: "completeMemo" }],
  });
  tables.textmap[101]!.nameZh = "完成《其他》后可升级";
  expect(() => readUpgrades(tables, 1019, entries, [])).toThrow("1019:4");
});

test("能力按解锁文案匹配等级及附加对话", ({ onTestFinished }) => {
  const fixture = createFixture({
    226: [
      [6, 11],
      [4, 1018],
    ],
    474: [
      [
        11,
        null,
        null,
        null,
        "NpcStar_Ability_11_1",
        { text: "亲密度达到6级解锁" },
        null,
        null,
        "2011006",
      ],
      [
        1018,
        null,
        null,
        null,
        "NpcStar_Ability_1018_1",
        { text: "亲密度达到4级，完成后续对话解锁" },
        null,
        null,
        "2047002",
      ],
    ],
  });
  onTestFinished(fixture.cleanup);
  expect(
    readAbilities(fixture.input.tables, 11, []).abilities[0]?.additionalRequirement,
  ).toBeNull();
  expect(readAbilities(fixture.input.tables, 1018, []).abilities[0]?.additionalRequirement).toEqual(
    {
      description: "亲密度达到4级，完成后续对话解锁",
      taskId: 2047002,
    },
  );
});

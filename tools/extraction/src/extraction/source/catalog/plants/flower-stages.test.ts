import { expect, test } from "vite-plus/test";
import { createFixture, type FixtureRows } from "../../neighbors/fixtures/tables.ts";
import { flowerStageReader } from "./flower-stages.ts";

function hybridRows(): FixtureRows {
  const stock = (id: number, name: string) => [
    id,
    { text: name },
    27,
    null,
    null,
    null,
    "花株",
    null,
    "星屿特产",
    "黄色",
    null,
    null,
    null,
    "杂交花",
  ];
  return {
    245: [[51, 17, 17, 32]],
    723: [[32, null, 51]],
    327: [
      [17, { text: "奶黄冰凌花" }],
      stock(51, "奶黄冰凌花株"),
      stock(32, "奶黄冰凌花苞"),
      stock(88, "奶黄冰凌花苗"),
      stock(89, "花苗"),
    ],
    334: [
      [
        88,
        ...Array<null>(26).fill(null),
        { text: "意外产生的奶黄冰凌花的花苗，\n悉心浇水培育的产物。" },
      ],
    ],
  };
}

function read(rows: FixtureRows) {
  const fixture = createFixture(rows);
  try {
    const { tables } = fixture.input;
    const reader = flowerStageReader({ tables, main: tables.byId(327) });
    return reader(tables.rows(245)[0], 17);
  } finally {
    fixture.cleanup();
  }
}

test("花苞双向关联，杂交花苗依据说明和标签归属，不依赖花苗名称拼接或相邻编号", () => {
  const result = read(hybridRows());
  expect(result).toMatchObject({ budItemId: 32, seedlingItemId: 88 });
  expect(result.budSources.map((source) => source.table)).toEqual([245, 723]);
  expect(result.seedlingSources.map((source) => source.table)).toEqual([
    245, 327, 327, 1, 327, 334, 1,
  ]);
});

test("已配置花苗优先沿阶段表回查，拒绝多个前序或不回指花株的花苞", () => {
  const rows = hybridRows();
  rows[334] = [];
  rows[723].push([88, null, 32]);
  expect(read(rows).seedlingItemId).toBe(88);
  rows[723].push([89, null, 32]);
  expect(() => read(rows)).toThrow(/Ambiguous seedling links/);
  rows[723][0][2] = 99;
  expect(() => read(rows)).toThrow(/Inconsistent flower bud/);
});

test("缺少明确归属、重复指向同花色、颜色冲突或另有阶段去向的花苗不能补录", () => {
  const rows = hybridRows();
  rows[334].push([89, ...rows[334][0].slice(1)]);
  expect(() => read(rows)).toThrow(/Expected one hybrid seedling/);
  rows[334] = [];
  expect(() => read(rows)).toThrow(/Expected one hybrid seedling/);
  const conflict = hybridRows();
  conflict[327][3][9] = "红色";
  expect(() => read(conflict)).toThrow(/Unconfirmed hybrid seedling/);
  const linked = hybridRows();
  linked[723].push([88, null, 99]);
  expect(() => read(linked)).toThrow(/Unconfirmed hybrid seedling/);
});

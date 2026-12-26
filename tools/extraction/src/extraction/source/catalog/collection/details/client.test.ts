import { expect, test } from "vite-plus/test";
import type { ContentContext } from "../../context.ts";
import type { TableRow } from "../../../../types.ts";
import { creatureSize } from "./client.ts";

import { projectTreeDrops, treeDrops } from "./tree-drops.ts";
import { treeInvestigation } from "./tree-investigation.ts";
import { readPoolIndex } from "../../../random-pools/read.ts";
import { verifyTreeDrops, verifyTreeInvestigation } from "../../../../../verify/tree-drops.ts";
import { verifyProofSources } from "../../../../../verify/collection.ts";
import { CollectionEvidenceBuilder } from "../evidence.ts";

interface FakeRow extends TableRow {
  values: Record<number, number | string | number[] | null>;
}

function row(root: number, id: number, values: FakeRow["values"]): FakeRow {
  return { root, rowOffset: id * 10, values: { 0: id, ...values } };
}

function context(rows: FakeRow[]) {
  const tables = {
    rows: (root: number) => rows.filter((entry) => entry.root === root),
    byId: (root: number) =>
      new Map(
        rows
          .filter((entry) => entry.root === root)
          .map((entry) => [entry.values[0] as number, entry]),
      ),
    id: (entry: FakeRow) => entry.values[0] as number,
    uint: (entry: FakeRow | undefined, field: number) => {
      const value = entry?.values[field];
      return typeof value === "number" ? value : null;
    },
    float: (entry: FakeRow | undefined, field: number) => {
      const value = entry?.values[field];
      return typeof value === "number" ? value : null;
    },
    string: (entry: FakeRow | undefined, field: number) => {
      const value = entry?.values[field];
      return typeof value === "string" ? value : null;
    },
    vector: (entry: FakeRow | undefined, field: number) => {
      const value = entry?.values[field];
      return Array.isArray(value) ? value : null;
    },
    text: (entry: FakeRow | undefined, field: number) => {
      const value = entry?.values[field];
      return typeof value === "number" ? `text:${value}` : null;
    },
    textmap: {},
  };
  const main = new Set(rows.filter((entry) => entry.root === 327).map((entry) => entry.values[0]));
  return {
    tables,
    randomPools: readPoolIndex(tables as unknown as ContentContext["tables"]),
    main: { has: (id: number) => main.has(id) },
    vocabulary: {
      scales: new Map(
        rows.filter((entry) => entry.root === 135).map((entry) => [entry.values[0], entry]),
      ),
    },
  } as unknown as ContentContext;
}

test("creature size multiplies table endpoints by the configured size factor", () => {
  const scale = row(135, 43052, { 3: 100, 4: 26, 5: 46, 6: 0.2 });
  const result = creatureSize(context([scale]), 43052);

  expect(result.value).toEqual({ min: 5.2, max: 9.2 });
  expect(result.sources).toEqual([
    {
      file: "prepared/ed.obb",
      table: 135,
      row: 43052,
      rowOffset: 430520,
      fields: [0, 3, 4, 5, 6],
    },
  ]);
});

test("creature size remains null for incomplete settings and rejects inverted ranges", () => {
  const incomplete = creatureSize(context([row(135, 41001, { 4: 60 })]), 41001);
  expect(incomplete.value).toBeNull();

  const missingMultiplier = creatureSize(context([row(135, 41001, { 4: 60, 5: 120 })]), 41001);
  expect(missingMultiplier.value).toBeNull();

  expect(() => creatureSize(context([row(135, 41001, { 4: 120, 5: 60 })]), 41001)).toThrow(
    /minimum size exceeds maximum/,
  );
});

test("tree drops join by configured group and leave unsupported quantity and chance null", () => {
  const tree = row(722, 50193, { 1: 30161, 5: 40000 });
  const drop = row(575, 40000, { 1: 1, 2: 30108, 5: 270 });
  const result = treeDrops(context([tree, drop, row(327, 30161, {}), row(327, 30108, {})]), 50193);

  expect(result.value).toEqual([
    {
      itemId: 30161,
      poolId: null,
      weight: null,
    },
    {
      itemId: 30108,
      poolId: 40000,
      weight: 270,
    },
  ]);
  expect(result.reason).toBe("drop_mode_or_positive_total_weight_unconfirmed");
});

function weightedTree(weights: number[], mode = 2) {
  const rewards = weights.map((weight, index) => ({
    ...row(575, 40000, { 1: mode, 2: 30100 + index, 4: 1, 5: weight, 15: index === 3 ? 1 : null }),
    rowOffset: 400000 + index,
  }));
  return context([
    row(722, 50193, { 1: 30161, 2: 3, 3: "65,30,5", 5: 40000 }),
    row(327, 30161, {}),
    ...weights.map((_, index) => row(327, 30100 + index, {})),
    ...rewards,
    row(336, 1, { 1: 2, 2: 2 }),
  ]);
}

test.each([
  [630, 270, 25, 18, 19, 19, 19],
  [630, 270, 25, 32],
  [630, 270, 25, 28],
  [630, 270, 25],
  [1000],
  [0, 1000],
])("树木保留原始权重，不推断最终掉落概率：%j", (...weights) => {
  const source = weightedTree(weights);
  const result = treeDrops(source, 50193);
  expect(result.value?.slice(1).map((drop) => drop.weight)).toEqual(weights);
  expect(result.value?.[0]).toMatchObject({ poolId: null, weight: null });
  expect(result.sources.filter((entry) => entry.table === 575)).toHaveLength(weights.length);
  verifyTreeDrops(source.tables, 50193, result.value);
});

test("未知模式和零总权重保持概率为空，非法配置停止提取", () => {
  for (const source of [weightedTree([270, 630], 1), weightedTree([0, 0])]) {
    const result = treeDrops(source, 50193);
    expect(result.value?.every((drop) => Object.keys(drop).length === 3)).toBe(true);
    verifyTreeDrops(source.tables, 50193, result.value);
  }
  for (const weights of [[-1], [0.5], [Number.NaN]])
    expect(() => treeDrops(weightedTree(weights), 50193)).toThrow(/Invalid tree drop weight/);
  expect(() => treeDrops(context([row(722, 1, { 5: 99 })]), 1)).toThrow(/Missing tree drop group/);
  expect(() => treeDrops(context([row(722, 1, { 1: 99 })]), 1)).toThrow(/Unresolved tree fruit/);
  expect(() =>
    treeDrops(context([row(722, 1, { 5: 99 }), row(575, 99, { 1: 2, 2: 3, 5: 1 })]), 1),
  ).toThrow(/Unresolved tree drop item/);
  expect(treeDrops(context([row(722, 1, {})]), 1).value).toBeNull();
});

test("独立校验拒绝概率、权重和掉落条目篡改", () => {
  const source = weightedTree([630, 270, 25]);
  const value = treeDrops(source, 50193).value!;
  for (const changed of [
    value.slice(0, -1),
    value.map((drop, index) => (index === 1 ? { ...drop, weight: 629 } : drop)),
    value.map((drop, index) => (index === 1 ? { ...drop, poolId: null } : drop)),
  ])
    expect(() => verifyTreeDrops(source.tables, 50193, changed)).toThrow(/Independent tree drops/);
});

test("伐木池保留重复候选，图鉴按物品和来源去重", () => {
  const source = context([
    row(722, 50193, { 1: 30161, 5: 40000 }),
    row(327, 30161, {}),
    row(575, 40000, { 1: 2, 2: 30161, 4: 1, 5: 20 }),
    { ...row(575, 40000, { 1: 2, 2: 30161, 4: 2, 5: 10 }), rowOffset: 400001 },
  ]);
  const drops = treeDrops(source, 50193);
  expect(drops.value?.map((entry) => entry.weight)).toEqual([null, 20, 10]);
  expect(projectTreeDrops(drops.value)).toEqual([
    { itemId: 30161, source: "fruit" },
    { itemId: 30161, source: "felling" },
  ]);
  verifyTreeDrops(source.tables, 50193, drops.value);
});

test("全树调查区分未配置随机池和池号无法解析", () => {
  const source = context([row(722, 1, {}), row(722, 2, { 5: 11 })]);
  const records = treeInvestigation(source);
  expect(records.map((record) => record.candidates)).toMatchObject([
    { poolId: null, poolResolved: null, totalWeight: null },
    { poolId: 11, poolResolved: false, totalWeight: null },
  ]);
  verifyTreeInvestigation(source.tables, records);
});

test("来源验证要求同组每一行参与概率分母", () => {
  const source = weightedTree([630, 270, 25]);
  const result = treeDrops(source, 50193);
  const builder = new CollectionEvidenceBuilder();
  builder.put(
    "item",
    50193,
    "detail.treeDrops",
    result.value,
    result.sources,
    "ID 关联",
    "整组权重归一化",
  );
  const proof = builder.records[0]!;
  verifyProofSources(proof, source.tables);
  expect(() =>
    verifyProofSources({ ...proof, sources: proof.sources.slice(0, -1) }, source.tables),
  ).toThrow(/Complete joined source rows/);
});

test("全树调查保留未确认候选并拒绝遗漏、候选值和来源篡改", () => {
  const source = weightedTree([630, 270, 25]);
  const records = treeInvestigation(source);
  verifyTreeInvestigation(source.tables, records);
  expect(records[0]?.candidates).toMatchObject({ totalWeight: 925, fruitWeights: "65,30,5" });
  expect(() => verifyTreeInvestigation(source.tables, [])).toThrow();
  expect(() =>
    verifyTreeInvestigation(
      source.tables,
      records.map((record) => ({
        ...record,
        candidates: { ...record.candidates, fruitWeights: "65,35,5" },
      })),
    ),
  ).toThrow();
  expect(() =>
    verifyTreeInvestigation(
      source.tables,
      records.map((record) => ({ ...record, sources: record.sources.slice(0, -1) })),
    ),
  ).toThrow();
});

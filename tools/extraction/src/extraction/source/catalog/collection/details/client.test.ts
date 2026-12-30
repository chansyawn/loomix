import { expect, test } from "vite-plus/test";
import type { ContentContext } from "../../context.ts";
import type { TableRow } from "../../../../types.ts";
import { creatureSize } from "./client.ts";

import { readTreeFruit } from "../../plants/tree-fruit.ts";
import type { SourceProof } from "../../../../model.ts";
import { plant } from "../../../../../../../../packages/schema/tests/fixture.ts";
import { treeInvestigation } from "./tree-investigation.ts";
import { readPoolIndex } from "../../../random-pools/read.ts";
import { verifyTreeFruit, verifyTreeInvestigation } from "../../../../../verify/trees.ts";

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

test("果实槽独立于伐木池，保留有果实、未设果实、未设树木三类来源", () => {
  const { tables, main } = context([
    row(722, 1, { 1: 10, 2: 3, 3: "65,30,5", 5: 100 }),
    row(722, 2, { 5: 100 }),
    row(327, 10, {}),
    row(575, 100, { 1: 2, 2: 10, 4: 2, 5: 50 }),
  ]);
  const proofs: SourceProof[] = [];
  const fruit = readTreeFruit({ tables, main }, proofs);
  const items = [1, 2, 3].map((id) => ({ ...plant(id), fruitItemId: fruit(id) }));
  expect(items.map((item) => item.fruitItemId)).toEqual([10, null, null]);
  const evidence = proofs.map(({ id, field, status, sources, ruleId, reasonCode }) => ({
    entity: { collection: "catalog.items", id },
    fieldPath: field,
    status,
    sources,
    ruleId,
    reasonCode,
  }));
  expect(proofs.map((p) => p.sources)).toMatchObject([
    [{ table: 722, fields: [0, 1], rowOffset: 10 }],
    [{ table: 722, fields: [0, 1], rowOffset: 20 }],
    [{ kind: "tableScan", table: 722 }],
  ]);
  verifyTreeFruit(items, tables, evidence);
  expect(() => verifyTreeFruit([plant(1)], tables, evidence)).toThrow(/树木果实/);
  expect(() => verifyTreeFruit(items, tables, evidence.slice(1))).toThrow(/field provenance/);
  evidence[0].sources = evidence[1].sources;
  expect(() => verifyTreeFruit(items, tables, evidence)).toThrow(/sources/);
  expect(() => readTreeFruit(context([row(722, 1, { 1: 99 })]), [])(1)).toThrow(/果实物品不存在/);
});

function weightedTree(weights: number[]) {
  const rewards = weights.map((weight, index) => ({
    ...row(575, 40000, { 1: 2, 2: 30100 + index, 4: 1, 5: weight, 15: index === 3 ? 1 : null }),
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

test("全树调查区分未配置随机池和池号无法解析", () => {
  const source = context([row(722, 1, {}), row(722, 2, { 5: 11 })]);
  const records = treeInvestigation(source);
  expect(records.map((record) => record.candidates)).toMatchObject([
    { poolId: null, poolResolved: null, totalWeight: null },
    { poolId: 11, poolResolved: false, totalWeight: null },
  ]);
  verifyTreeInvestigation(source.tables, records);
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

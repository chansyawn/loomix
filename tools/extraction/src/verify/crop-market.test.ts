import { expect, test } from "vite-plus/test";
import { plant } from "../../../../packages/schema/tests/fixture.ts";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import type { SourceProof } from "../extraction/model.ts";
import { readCropMarketRanges } from "../extraction/source/catalog/plants/market.ts";
import { createFixture } from "../extraction/source/neighbors/fixtures/tables.ts";
import { verifyCropMarketRanges } from "./plants.ts";

test("菜市上下限按收获物品相独立读取，缺少记录时不推算", ({ onTestFinished }) => {
  const fixture = createFixture({
    151: [
      [120027, 6, 24],
      [120028, 12, 48],
    ],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const proofs: SourceProof[] = [];
  const ranges = readCropMarketRanges(tables, proofs);
  expect([...ranges]).toEqual([
    [120027, { min: 6, max: 24 }],
    [120028, { min: 12, max: 48 }],
  ]);
  const items = [120027, 120028, 120166].map((id) => ({
    ...plant(id),
    plantType: "crop" as const,
    marketPriceRange: ranges.get(id),
  }));
  const evidence: FieldProvenance[] = proofs.map(
    ({ id, field, status, ruleId, reasonCode, sources }) => ({
      entity: { collection: "catalog.items", id },
      fieldPath: field,
      status,
      ruleId,
      reasonCode,
      sources,
    }),
  );
  verifyCropMarketRanges(items, tables, evidence);
  expect(() => verifyCropMarketRanges(items, tables, evidence.slice(1))).toThrow(/provenance/);
  expect(() => verifyCropMarketRanges(items.slice(1), tables, evidence)).toThrow(/listed crop/);
  items[1].marketPriceRange = { min: 12, max: 50 };
  expect(() => verifyCropMarketRanges(items, tables, evidence)).toThrow(/120028/);
});

test("重复、倒置或残缺的菜市区间阻止提取", ({ onTestFinished }) => {
  for (const rows of [
    [
      [1, 3, 6],
      [1, 4, 7],
    ],
    [[1, 6, 3]],
    [[1, 3, null]],
  ]) {
    const fixture = createFixture({ 151: rows });
    onTestFinished(fixture.cleanup);
    expect(() => readCropMarketRanges(fixture.input.tables, [])).toThrow();
  }
});

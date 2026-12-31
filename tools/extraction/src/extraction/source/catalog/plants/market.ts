import assert from "node:assert/strict";
import { CropMarketRangeSchema, type CropMarketRange } from "@loomix/schema/catalog";
import { profile } from "../../../../profile.ts";
import { fieldSource } from "../../../evidence/table.ts";
import type { SourceProof } from "../../../model.ts";
import type { Tables } from "../../decode/tables.ts";

export function readCropMarketRanges(tables: Tables, proofs: SourceProof[]) {
  const ranges = new Map<number, CropMarketRange>();
  for (const row of tables.rows(profile.roots.cropMarketPrices)) {
    const id = tables.id(row);
    assert.ok(!ranges.has(id), `Duplicate crop market price range ${id}`);
    // 同种作物的不同品相各有独立记录，不能按格连常规售价的倍数补齐缺项。
    const range = CropMarketRangeSchema.parse({
      min: tables.uint(row, 1),
      max: tables.uint(row, 2),
    });
    ranges.set(id, range);
    proofs.push({
      owner: "item",
      id,
      field: "marketPriceRange",
      status: "confirmed",
      sources: [fieldSource(row, [0, 1, 2])],
      ruleId: "client.catalog.marketPriceRange",
      reasonCode: null,
    });
  }
  return ranges;
}

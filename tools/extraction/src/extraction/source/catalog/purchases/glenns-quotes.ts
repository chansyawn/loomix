import assert from "node:assert/strict";
import type { PurchaseOfferSource } from "@loomix/schema/catalog";
import { profile } from "../../../../profile.ts";
import { fieldSource, type Entrance } from "./channels.ts";
import type { Tables } from "../../decode/tables.ts";
import type { TableRow } from "../../../types.ts";

const timestamp = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;

export function isHistoricalGlennsPage({ startsAt, endsAt }: Entrance) {
  return (
    startsAt !== null &&
    endsAt !== null &&
    timestamp.test(startsAt) &&
    timestamp.test(endsAt) &&
    startsAt < endsAt &&
    endsAt <= profile.purchases.glennsQuoteCutoff
  );
}

const kinds = new Map<string, PurchaseOfferSource["kind"]>([
  ["STORE_PAGE_DAILY_REFRESH", "dailyRefresh"],
  ["STORE_PAGE_FIXED", "fixedShelf"],
  ["STORE_PAGE_CROP_SEED", "cropSeed"],
]);

export function glennsQuoteSources(
  tables: Tables,
  pageRows: ReadonlyMap<number | null, TableRow>,
  displayGroups: ReadonlyMap<number | null, TableRow>,
  entrances: readonly Entrance[],
  tabIds: readonly number[],
) {
  const sources = new Map<string, PurchaseOfferSource>();
  const proof = [];
  for (const { pageId } of entrances) {
    const page = pageRows.get(pageId);
    assert.ok(page, `Missing Glenn's Goods page ${pageId}`);
    const type = tables.string(page, 4);
    const kind = type && kinds.get(type);
    assert.ok(kind, `Unknown Glenn's Goods page type ${type} on page ${pageId}`);
    const shopLevel = tables.uint(page, 2);
    assert.ok(shopLevel, `Missing shop level on page ${pageId}`);
    proof.push(fieldSource(page, [0, 2, 4, 6, 7, 11, 12, 15]));
    const displayGroupId = tables.uint(page, 15);
    const onDisplay = displayGroupId !== null;
    if (onDisplay) {
      const group = displayGroups.get(displayGroupId);
      assert.ok(group, `Missing display group ${displayGroupId} on page ${pageId}`);
      const slots = tables.string(group, 1) ?? "";
      assert.match(slots, /^[1-9]\d*(?:,[1-9]\d*)*$/, `Invalid display slots on page ${pageId}`);
      const positions = slots.split(",");
      assert.equal(
        new Set(positions).size,
        positions.length,
        `Duplicate display slot on page ${pageId}`,
      );
      assert.equal(
        positions.length,
        tables.uint(page, 7),
        `Display count mismatch on page ${pageId}`,
      );
      assert.equal(tabIds.length, 0, `Display page ${pageId} also references a shop tab`);
      proof.push(fieldSource(group, [0, 1]));
    }
    const key = `${kind}:${shopLevel}`;
    const source = { kind, shopLevel, onDisplay, tabIds: [...tabIds] };
    if (sources.has(key))
      assert.deepEqual(sources.get(key), source, `Conflicting locations on page ${pageId}`);
    sources.set(key, source);
  }
  return {
    sources: [...sources.values()].sort(
      (a, b) => a.kind.localeCompare(b.kind) || a.shopLevel - b.shopLevel,
    ),
    proof,
  };
}

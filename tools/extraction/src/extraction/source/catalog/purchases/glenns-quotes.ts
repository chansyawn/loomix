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
  entrances: readonly Entrance[],
  tabIds: readonly number[],
) {
  const categories = new Set<PurchaseOfferSource["kind"]>();
  const proof = entrances.map(({ pageId }) => {
    const page = pageRows.get(pageId);
    assert.ok(page, `Missing Glenn's Goods page ${pageId}`);
    const type = tables.string(page, 4);
    const kind = type && kinds.get(type);
    assert.ok(kind, `Unknown Glenn's Goods page type ${type} on page ${pageId}`);
    categories.add(kind);
    return fieldSource(page, [0, 4, 6, 11, 12]);
  });
  return {
    sources: [...categories]
      .sort()
      .map((kind): PurchaseOfferSource => ({ kind, tabIds: [...tabIds] })),
    proof,
  };
}

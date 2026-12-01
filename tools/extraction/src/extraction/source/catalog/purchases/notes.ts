import { isDeepStrictEqual } from "node:util";
import { profile } from "../../../../profile.ts";
import type { PurchaseOffer } from "@loomix/schema/catalog";
import type { EvidenceSource } from "../../../evidence/domain-schema.ts";
import type { TableRow } from "../../../types.ts";
import type { Tables } from "../../decode/tables.ts";
import { fieldSource, type Entrance } from "./channels.ts";

export interface ShelfOffer {
  offer: PurchaseOffer;
  row: TableRow;
  tier?: TableRow;
  pages: Entrance[];
}

function windowSources(pages: Entrance[], pageRows: ReturnType<Tables["byId"]>) {
  const { startsAt, endsAt } = pages[0]!;
  if (!startsAt || !endsAt || startsAt >= endsAt) return;
  const timestamp = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;
  if (!timestamp.test(startsAt) || !timestamp.test(endsAt)) return;
  if (!pages.every((page) => page.startsAt === startsAt && page.endsAt === endsAt)) return;
  return pages.map(({ pageId }) => fieldSource(pageRows.get(pageId)!, [11, 12]));
}

export function readShelfNotes(offers: ShelfOffer[], tables: Tables) {
  const notes: { offer: PurchaseOffer; note: string; sources: EvidenceSource[] }[] = [];
  const groups = new Map<string, ShelfOffer[]>();
  for (const entry of offers) {
    const { shopId, deliveredItemId, currencyItemId } = entry.offer;
    const key = `${shopId}:${deliveredItemId}:${currencyItemId}`;
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  const pageRows = tables.byId(profile.purchases.pages);
  for (const group of groups.values()) {
    if (group.every(({ offer }) => isDeepStrictEqual(offer.price, group[0]!.offer.price))) continue;
    for (const entry of group) {
      const { offer, row, tier, pages } = entry;
      const window = windowSources(pages, pageRows);
      if (!window) continue;
      notes.push({
        offer,
        note: "任务/限时货架",
        sources: [
          fieldSource(row, [0, 1, 2, 10, 11]),
          ...(tier ? [fieldSource(tier, [0, 1, 2])] : []),
          ...pages.flatMap((page) => page.sources),
          ...window,
        ],
      });
    }
  }
  return notes;
}

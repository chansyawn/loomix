import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { ShopTab } from "@loomix/schema/catalog";
import { IdSchema } from "@loomix/schema/common";
import { z } from "zod";
import { profile } from "../../../../profile.ts";
import { digest } from "../../../../workflow/hashing.ts";
import type { EvidenceSource } from "../../../evidence/domain-schema.ts";
import type { IndexedAsset } from "../../../types.ts";
import { readConfigAssets, type ExportedConfigAsset } from "../../decode/config-assets.ts";
import { hashTextKey, type Tables } from "../../decode/tables.ts";
import { textSource } from "./channels.ts";

const file = "prepared/glenns-shop-ui.json";
const storeTabsSchema = z.object({
  "1": z.object({
    storeId: z.literal(1),
    packetTabInfos: z
      .object({
        $type: z.literal("CommonStoreTabInfo, Assembly-CSharp"),
        storeTabId: IdSchema,
        name: z.object({ textId: z.string().min(1) }),
        FilterDatas: z
          .object({
            $type: z.literal("StoreTabFilterByGroupIdInfo, Assembly-CSharp"),
            groupIds: IdSchema.array().min(1),
          })
          .array()
          .min(1),
      })
      .array()
      .min(1),
  }),
});

export interface GlennsShopUi {
  tabs: ShopTab[];
  tabIdsByGroup: ReadonlyMap<number, readonly number[]>;
  source: Extract<EvidenceSource, { kind: "assetJson" }>;
  tabEvidence: EvidenceSource[];
}

function exportedShopUi(assets: readonly ExportedConfigAsset[]) {
  const matches = assets.filter(({ name }) => name === profile.purchases.glennsShopUi);
  assert.equal(matches.length, 1, "Exact Glenn's Goods shop UI object");
  return matches[0]!;
}

export function writeGlennsShopUi(work: string, assets: readonly ExportedConfigAsset[]) {
  fs.copyFileSync(exportedShopUi(assets).file, path.join(work, file));
}

export function verifyGlennsShopUiExport(work: string, assets: readonly ExportedConfigAsset[]) {
  assert.ok(
    fs.readFileSync(path.join(work, file)).equals(fs.readFileSync(exportedShopUi(assets).file)),
    "Frozen Glenn's Goods shop UI bytes",
  );
}

export function readGlennsShopUi(
  work: string,
  assets: readonly IndexedAsset[],
  tables: Tables,
): GlennsShopUi {
  const matches = readConfigAssets(work, assets).filter(
    ({ Name }) => Name === profile.purchases.glennsShopUi,
  );
  assert.equal(matches.length, 1, "Exact Glenn's Goods shop UI locator");
  const asset = matches[0]!;
  const bytes = fs.readFileSync(path.join(work, file));
  const { packetTabInfos } = storeTabsSchema.parse(JSON.parse(bytes.toString()))["1"];
  const source = {
    kind: "assetJson",
    file,
    source: asset.Source,
    pathId: asset.PathID,
    pointer: "/1/packetTabInfos",
    sha256: digest(bytes),
  } as const;
  const tabs: ShopTab[] = [];
  const tabIdsByGroup = new Map<number, number[]>();
  const tabEvidence: EvidenceSource[] = [source];
  for (const { storeTabId: id, name, FilterDatas } of packetTabInfos) {
    assert.ok(
      tabs.every((tab) => tab.id !== id),
      `Duplicate Glenn's Goods tab ${id}`,
    );
    const key = hashTextKey(name.textId);
    const label = tables.textmap[key]?.nameZh;
    assert.ok(label, `Missing Glenn's Goods tab label ${name.textId}`);
    tabs.push({ id, name: label });
    tabEvidence.push(textSource(tables, key, label));
    const groups = new Set(FilterDatas.flatMap((filter) => filter.groupIds));
    for (const group of groups) {
      const tabIds = tabIdsByGroup.get(group) ?? [];
      tabIds.push(id);
      tabIdsByGroup.set(group, tabIds);
    }
  }
  return { tabs, tabIdsByGroup, source, tabEvidence };
}

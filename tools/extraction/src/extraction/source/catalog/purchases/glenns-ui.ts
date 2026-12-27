import assert from "node:assert/strict";
import type { ShopTab } from "@loomix/schema/catalog";
import { IdSchema } from "@loomix/schema/common";
import { z } from "zod";
import type { EvidenceSource } from "../../../evidence/domain-schema.ts";
import type { IndexedAsset } from "../../../types.ts";
import { readConfigJson } from "../../decode/config-assets.ts";
import { hashTextKey, type Tables } from "../../decode/tables.ts";
import { textSource } from "./channels.ts";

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

export function readGlennsShopUi(
  work: string,
  assets: readonly IndexedAsset[],
  tables: Tables,
): GlennsShopUi {
  const config = readConfigJson(work, assets, "glennsShopUi");
  const { packetTabInfos } = storeTabsSchema.parse(config.value)["1"];
  const source = { ...config.source, pointer: "/1/packetTabInfos" };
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

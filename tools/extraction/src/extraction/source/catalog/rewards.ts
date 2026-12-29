import assert from "node:assert/strict";
import type {
  CategoryReward,
  ItemAmount,
  RewardCategory,
  RewardDisplay,
} from "@loomix/schema/catalog";
import type { EvidenceSource, FieldProvenance } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { CatalogObservation, WithImageUses } from "../../model.ts";
import type { TableRow } from "../../types.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import { profile } from "../../../profile.ts";
import type { Tables } from "../decode/tables.ts";
import type { imageCollector } from "../images.ts";
import { plainText } from "./model.ts";

const categories = new Map<string, RewardCategory>([
  ["鱼", "aquatic"],
  ["赶海生物", "coastal"],
  ["昆虫", "terrestrial"],
  ["家具", "furniture"],
  ["服装", "clothing"],
  ["作物果实", "crop"],
  ["花", "flower"],
  ["烹饪制造", "dish"],
]);

export function confirmedField(
  collection: string,
  id: number,
  fieldPath: string,
  sources: EvidenceSource[],
  ruleId: string,
): FieldProvenance {
  return {
    entity: { collection, id },
    fieldPath,
    sources,
    ruleId,
    status: "confirmed",
    reasonCode: null,
  };
}

export function rewardReader(
  tables: Tables,
  catalog: CatalogObservation,
  images: ReturnType<typeof imageCollector>,
) {
  const proofs: FieldProvenance[] = [];
  const listed = new Set(
    catalog.items.filter((item) => item.kind !== "reference").map((item) => item.id),
  );
  const groups = groupBy(tables.rows(575), (row) => tables.id(row));
  const main = tables.byId(profile.roots.items);
  const ui = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const titles = groupBy(tables.rows(566), (row) => tables.uint(row, 1));
  const displays = new Map<number, WithImageUses<RewardDisplay>>();

  function amount(itemId: number, quantity: number): ItemAmount {
    assert.ok(
      Number.isSafeInteger(itemId) && itemId > 0 && Number.isSafeInteger(quantity) && quantity > 0,
      `无效奖励 ${itemId} × ${quantity}`,
    );
    if (!listed.has(itemId) && !displays.has(itemId)) {
      const identity = main.get(itemId);
      const rows = ui.get(itemId);
      const display = rows?.[0];
      assert.ok(identity && display && rows?.length === 1, `奖励身份或展示记录不唯一 ${itemId}`);
      const type = tables.uint(identity, 2);
      const title = titles.get(itemId)?.[0];
      const titleKind = (["titlePrefix", "titleSuffix", "title"] as const)[
        tables.uint(title, 3, 0)
      ];
      let kind: RewardDisplay["kind"];
      if (type === 51 && title && titleKind && titles.get(itemId)?.length === 1) kind = titleKind;
      else if (type === 6) kind = "action";
      else if (type === 99) kind = "currency";
      else if (type === 8) kind = "item";
      else throw new Error(`请复核未收录奖品 ${itemId} 的类型 ${type}`);
      const nameRow = title ?? identity;
      const nameField = title ? 6 : 1;
      const name = plainText(tables.text(nameRow, nameField));
      const descRow = title ?? display;
      const descField = title ? 7 : 27;
      const description = plainText(tables.text(descRow, descField));
      assert.ok(name && description, `奖励文本缺失 ${itemId}`);
      const proof = (field: string, sources: EvidenceSource[]) =>
        confirmedField("catalog.rewardDisplays", itemId, field, sources, "client.rewards.display");
      proofs.push(
        proof("name", [fieldSource(nameRow, [nameField])]),
        proof("description", [fieldSource(descRow, [descField])]),
        proof("kind", [
          fieldSource(identity, [0, 2]),
          ...(title ? [fieldSource(title, [1, 3])] : []),
        ]),
      );
      const path = tables.string(display, 5) || tables.string(display, 4);
      const use = images.configured(
        { kind: "rewardDisplay", id: itemId, field: "image" },
        path,
        "icon",
        [fieldSource(display, [0, 4, 5])],
        false,
        true,
      );
      displays.set(itemId, { id: itemId, name, kind, description, image: { use } });
    }
    return { itemId, quantity };
  }

  function group(row: TableRow, field: number, sources: EvidenceSource[]) {
    const id = tables.uint(row, field, 0);
    const entries = groups.get(id);
    assert.ok(entries?.length, `缺少奖组 ${id}`);
    sources.push(fieldSource(row, [0, field]));
    return entries.map((entry) => {
      assert.ok(
        tables.uint(entry, 1) === 1 && !tables.uint(entry, 3) && tables.uint(entry, 5) === 10000,
        `奖组 ${id} 需复核，无法按确定奖励处理`,
      );
      sources.push(fieldSource(entry, [0, 1, 2, 3, 4, 5]));
      return amount(tables.uint(entry, 2, 0), tables.uint(entry, 4, 0));
    });
  }
  function milestone(row: TableRow, sources: EvidenceSource[]) {
    sources.push(fieldSource(row, [0, 1, 2]));
    return {
      id: tables.id(row),
      threshold: tables.uint(row, 2, 0),
      rewards: group(row, 3, sources),
    };
  }
  const content = tables.byId(profile.roots.content);
  const collections = catalog.collections.map(({ id }) => {
    const row = content.get(id);
    assert.ok(row, `缺少集合配置 ${id}`);
    const sources: EvidenceSource[] = [];
    const completionRewards = group(row, 12, sources);
    proofs.push(
      confirmedField(
        "catalog.collections",
        id,
        "completionRewards",
        sources,
        "client.catalog.collection_rewards",
      ),
    );
    return { id, completionRewards };
  });
  const categoryRewards = tables.rows(103).map((row): CategoryReward => {
    const category = categories.get(tables.string(row, 1) ?? "");
    assert.ok(category, `请复核分类奖励 ${tables.id(row)}`);
    const sources: EvidenceSource[] = [];
    const entry = milestone(row, sources);
    proofs.push(
      confirmedField(
        "catalog.categoryRewards",
        entry.id,
        "$",
        sources,
        "client.catalog.category_rewards",
      ),
    );
    return { ...entry, category };
  });
  return { proofs, amount, milestone, collections, categoryRewards, displays };
}
export type RewardReader = ReturnType<typeof rewardReader>;

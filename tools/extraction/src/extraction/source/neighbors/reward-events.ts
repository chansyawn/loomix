import assert from "node:assert/strict";
import type { NeighborRewardEvent } from "@loomix/schema/neighbors";
import { groupBy } from "../../../workflow/group-by.ts";
import type { EvidenceSource, FieldProvenance } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { CatalogObservation } from "../../model.ts";
import type { TableRow } from "../../types.ts";
import { confirmedField } from "../catalog/rewards.ts";
import type { Tables } from "../decode/tables.ts";
import { isAllowedNeighbor } from "./allowlist.ts";

export function readRewardEvents(
  tables: Tables,
  catalog: Pick<CatalogObservation, "items" | "collections">,
  proofs: FieldProvenance[],
) {
  const events = tables.byId(420);
  const settings = groupBy(tables.rows(476), (row) => tables.uint(row, 1));
  const awards = groupBy(tables.rows(575), (row) => tables.id(row));
  const products = new Map(
    catalog.items.flatMap((item) =>
      item.kind === "inspoCard" ? [[item.id, item.craftingRecipe.productItemId] as const] : [],
    ),
  );
  const setsByMember = groupBy(
    catalog.collections.flatMap((set) =>
      set.memberKind === "furniture"
        ? (set.memberIds ?? []).map((itemId) => ({ itemId, setId: set.id }))
        : [],
    ),
    (entry) => entry.itemId,
  );
  const cardSettings = new Map<number, TableRow[]>();
  const rewardEvents: NeighborRewardEvent[] = [];

  // 同一事件类型还用于其他礼物。按事件身份核对专属奖组，不能合并同名事件。
  for (const [id, type] of [
    [6, "AFFAIR_NPC_DIY_CARD"],
    [7, "AFFAIR_NPC_PRESENT_GIFT_TO_PLAYER"],
    [16, "AFFAIR_NPC_FAVOR"],
    [17, "AFFAIR_NPC_FAVOR"],
  ] as const) {
    const event = events.get(id);
    assert.ok(event && tables.string(event, 8) === type, `请复核友邻事件 ${id}`);
    const minBondLevel = tables.uint(event, 2);
    assert.ok(minBondLevel, `友邻事件 ${id} 缺少亲密度要求`);
    const rows = settings.get(id);
    assert.ok(rows?.length, `友邻事件 ${id} 缺少奖励配置`);
    const sources: EvidenceSource[] = [fieldSource(event, [0, 2, 8])];
    let kind: NeighborRewardEvent["kind"];
    if (type === "AFFAIR_NPC_FAVOR") {
      // 表 476 的默认奖励类型指向表 511 的挚友服或秘方，通用菜谱奖池没有这个关联。
      const [row] = rows;
      assert.ok(row && rows.length === 1 && !tables.uint(row, 0) && !tables.uint(row, 3));
      const reward = tables.uint(row, 6);
      assert.ok(reward === 1 || reward === 2, `请复核友邻事件 ${id} 的奖励类型`);
      kind = reward === 1 ? "clothing" : "recipe";
      sources.push(fieldSource(row, [0, 1, 3, 6]));
    } else {
      kind = "inspoCard";
      const owners = new Set<number>();
      for (const row of rows) {
        const owner = tables.uint(row, 0, 0);
        if (!isAllowedNeighbor(owner)) continue;
        assert.ok(!owners.has(owner), `友邻 ${owner} 的事件 ${id} 有多个奖组`);
        owners.add(owner);
        assert.ok(tables.uint(row, 3) && !tables.uint(row, 6));
        const entries = cardSettings.get(owner) ?? [];
        entries.push(row);
        cardSettings.set(owner, entries);
        sources.push(fieldSource(row, [0, 1, 3, 6]));
      }
      assert.ok(owners.size, `友邻事件 ${id} 缺少专属创想卡奖组`);
    }
    rewardEvents.push({ id, kind, minBondLevel });
    proofs.push(
      confirmedField("neighbors.rewardEvents", id, "$", sources, "client.neighbors.reward_event"),
    );
  }

  function readEventCards(id: number) {
    const entries = cardSettings.get(id) ?? [];
    const sources: EvidenceSource[] = [];
    const inspoCardIds: number[] = [];
    let furnitureCollectionId: number | null = null;
    if (!entries.length) {
      sources.push({ kind: "tableScan", file: "prepared/ed.obb", table: 476 });
    } else {
      // 两条事件当前共用一个奖组。分流后必须分别记录，不能取并集冒充共同结果。
      const groups = new Set(entries.map((row) => tables.uint(row, 3, 0)));
      assert.ok(entries.length === 2 && groups.size === 1, `请复核友邻 ${id} 的创想卡事件分组`);
      const group = awards.get(tables.uint(entries[0], 3, 0));
      assert.ok(group?.length, `友邻 ${id} 的创想卡奖组不存在`);
      sources.push(...entries.map((row) => fieldSource(row, [0, 1, 3, 6])));
      const sets = new Set<number>();
      for (const row of group) {
        const card = tables.uint(row, 2, 0);
        const target = products.get(card);
        assert.ok(
          target &&
            [2, 3].includes(tables.uint(row, 1, 0)) &&
            !tables.uint(row, 3) &&
            tables.uint(row, 4) &&
            tables.uint(row, 5),
          `请复核友邻 ${id} 的事件奖品 ${card}`,
        );
        const matches = setsByMember.get(target);
        assert.equal(matches?.length, 1, `友邻 ${id} 的创想卡 ${card} 未指向唯一家具套组`);
        sets.add(matches![0]!.setId);
        inspoCardIds.push(card);
        sources.push(fieldSource(row, [0, 1, 2, 3, 4, 5]));
      }
      inspoCardIds.sort((a, b) => a - b);
      assert.equal(
        new Set(inspoCardIds).size,
        inspoCardIds.length,
        `友邻 ${id} 的事件奖组有重复卡片`,
      );
      assert.equal(sets.size, 1, `友邻 ${id} 的创想卡跨越多个家具套组`);
      furnitureCollectionId = [...sets][0]!;
    }
    proofs.push(
      confirmedField(
        "neighbors.neighbors",
        id,
        "exclusiveRewards.inspoCardIds",
        sources,
        "client.neighbors.event_cards",
      ),
    );
    return { inspoCardIds, furnitureCollectionId };
  }
  return { rewardEvents, readEventCards };
}

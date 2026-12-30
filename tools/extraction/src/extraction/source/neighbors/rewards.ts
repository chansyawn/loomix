import assert from "node:assert/strict";
import type { ExclusiveRewards, Keepsake, Neighbors } from "@loomix/schema/neighbors";
import { acquisitionHintIds } from "@loomix/schema/catalog";
import { readRewardEvents } from "./reward-events.ts";
import type { Tables } from "../decode/tables.ts";
import type { CatalogObservation } from "../../model.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import { confirmedField, type RewardReader } from "../catalog/rewards.ts";
import { neighborAllowlist } from "./allowlist.ts";
import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";

// 称号后缀没有友邻引用。按表 566 的前缀名称、成对身份和共同解锁条件复核。
const titleParts = new Map<number, [number, number]>([
  [11, [70050, 70051]],
  [12, [70016, 70017]],
  [1008, [70028, 70029]],
  [1009, [70020, 70021]],
  [1010, [70022, 70023]],
  [1011, [70018, 70019]],
  [1013, [70026, 70027]],
  [1015, [70030, 70031]],
  [1017, [70032, 70033]],
  [1018, [70056, 70057]],
  [1019, [70048, 70049]],
]);

function createBondGiftReader(tables: Tables, catalog: CatalogObservation) {
  const gifts = tables.byId(511);
  const recipes = tables.byId(profile.roots.recipes);
  const clothing = new Set(
    catalog.items.filter((item) => item.kind === "clothing").map((item) => item.id),
  );
  const awards = tables
    .rows(575)
    .filter((row) => tables.uint(row, 1) === 1 && clothing.has(tables.uint(row, 2, 0)));
  const groups = groupBy(awards, (row) => tables.id(row));
  const byItem = groupBy(awards, (row) => tables.uint(row, 2));
  return function readBondGifts(id: number, name: string, sources: EvidenceSource[]) {
    const gift = gifts.get(id);
    if (!gift) return { recipeItemId: null, clothingItemIds: [] };
    const outfit = tables.uint(gift, 1);
    const recipeItemId = tables.uint(gift, 2);
    const recipe = recipes.get(recipeItemId);
    assert.ok(outfit && clothing.has(outfit), `请复核 ${name} 的挚友服`);
    assert.ok(
      recipeItemId && recipe && tables.uint(recipe, 44) === id,
      `请复核 ${name} 的专属秘方`,
    );
    sources.push(fieldSource(gift, [0, 1, 2]), fieldSource(recipe, [0, 44]));
    // 只在整组确定发放时补入同行配饰，随后逐件核对亲密度事项提示。
    const clothingItemIds = new Set([outfit]);
    for (const award of byItem.get(outfit) ?? []) {
      const group = groups.get(tables.id(award))!;
      if (group.length < 2) continue;
      for (const entry of group) {
        assert.ok(
          !tables.uint(entry, 3) && tables.uint(entry, 5) === 10000,
          `请复核 ${name} 的挚友服奖组 ${tables.id(award)}`,
        );
        sources.push(fieldSource(entry, [0, 1, 2, 3, 5]));
        clothingItemIds.add(tables.uint(entry, 2, 0));
      }
    }
    return { recipeItemId, clothingItemIds: [...clothingItemIds] };
  };
}

export function readNeighborRewards(
  tables: Tables,
  catalog: CatalogObservation,
  rewards: RewardReader,
  commonUnlocks: Neighbors["commonUnlocks"],
) {
  const { rewardEvents, readEventCards } = readRewardEvents(tables, catalog, rewards.proofs);
  const rows = groupBy(tables.rows(698), (row) => tables.uint(row, 1));
  const ui = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const hints = tables.byId(profile.roots.acquisitionHints);
  const readBondGifts = createBondGiftReader(tables, catalog);
  const titles = new Map(tables.rows(566).map((row) => [tables.uint(row, 1), row]));
  const titleUnlocks = commonUnlocks.filter((unlock) => unlock.unlocksExclusiveTitles);
  const [titleUnlock] = titleUnlocks;
  assert.ok(titleUnlock && titleUnlocks.length === 1, "请复核亲密度称号解锁");
  const seen = new Set<number>();
  const neighbors = neighborAllowlist.map(({ id, name }) => {
    const records = rows.get(id) ?? [];
    const keepsakes = records
      .map((row): Keepsake => {
        const value = (field: number) => tables.uint(row, field, 0);
        const pass = value(3);
        assert.ok(pass === 0 || pass === 1);
        assert.equal(Boolean(value(6)), Boolean(value(7)), `再次兑换消耗不完整 ${value(0)}`);
        return {
          id: tables.id(row),
          rank: value(2),
          requiresPass: pass === 1,
          cost: { itemId: value(4), quantity: value(5) },
          repeatCost: value(6) ? { itemId: value(6), quantity: value(7) } : null,
          reward: rewards.amount(value(8), value(9)),
        };
      })
      .sort((a, b) => a.rank - b.rank || Number(a.requiresPass) - Number(b.requiresPass));
    if (records.length)
      rewards.proofs.push(
        confirmedField(
          "neighbors.neighbors",
          id,
          "keepsakes",
          records.map((row) => fieldSource(row, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])),
          "client.neighbors.keepsakes",
        ),
      );
    const mapping = titleParts.get(id);
    assert.ok(mapping, `请复核友邻专属奖励 ${id}`);
    const [prefix, suffix] = mapping;
    const { furnitureCollectionId, inspoCardIds } = readEventCards(id);
    const sources: EvidenceSource[] = [];
    function checkHint(itemId: number, expected: string, sourceId?: number) {
      const displays = ui.get(itemId);
      assert.ok(displays?.length, `友邻奖励缺少展示配置 ${itemId}`);
      for (const display of displays) {
        const hint = (tables.vector(display, 2) ?? [])
          .map((key) => hints.get(key))
          .find(
            (row) =>
              row &&
              (sourceId === undefined || tables.id(row) === sourceId) &&
              tables.text(row, 1) === expected,
          );
        assert.ok(hint, `请复核 ${name} 的奖励来源 ${itemId}`);
        sources.push(fieldSource(display, [0, 2]), fieldSource(hint, [0, 1]));
      }
    }
    const { recipeItemId, clothingItemIds } = readBondGifts(id, name, sources);
    if (furnitureCollectionId) {
      checkHint(furnitureCollectionId, `${name}赠礼获得`);
      checkHint(furnitureCollectionId, `${name}友邻事件可获得相关创想卡`);
    }
    if (recipeItemId) checkHint(recipeItemId, `${name}友邻事件获得`);
    for (const itemId of clothingItemIds)
      checkHint(itemId, "完成友邻亲密度事项", acquisitionHintIds.bondTasks);
    const titleIds = [prefix, suffix];
    titleIds.forEach((itemId, index) => {
      const title = titles.get(itemId);
      assert.ok(
        title &&
          tables.uint(title, 3, 0) === index &&
          tables.text(title, 7) === `友邻亲密度等级${titleUnlock.unlockLevel}级后获得。`,
        `请复核 ${name} 的专属称号 ${itemId}`,
      );
      if (!index) assert.ok(tables.text(title, 6)?.includes(name));
      sources.push(fieldSource(title, [1, 3, 6, 7]));
      rewards.amount(itemId, 1);
    });
    for (const key of [
      furnitureCollectionId,
      ...inspoCardIds,
      recipeItemId,
      ...titleIds,
      ...clothingItemIds,
    ]) {
      if (!key) continue;
      assert.ok(!seen.has(key), `重复的友邻专属奖励 ${key}`);
      seen.add(key);
    }
    const exclusiveRewards: ExclusiveRewards = {
      furnitureCollectionId,
      inspoCardIds,
      recipeItemId,
      clothingItemIds,
      titleIds,
    };
    rewards.proofs.push(
      confirmedField(
        "neighbors.neighbors",
        id,
        "exclusiveRewards",
        sources,
        "client.neighbors.exclusive_rewards",
      ),
    );
    return { id, keepsakes, exclusiveRewards };
  });
  return { neighbors, rewardEvents };
}

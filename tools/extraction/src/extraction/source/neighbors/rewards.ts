import assert from "node:assert/strict";
import {
  neighborRewardLevels,
  type ExclusiveRewards,
  type Keepsake,
} from "@loomix/schema/neighbors";
import type { Tables } from "../decode/tables.ts";
import type { CatalogObservation } from "../../model.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import { confirmedField, type RewardReader } from "../catalog/rewards.ts";
import { neighborAllowlist } from "./allowlist.ts";
import { profile } from "../../../profile.ts";
import { groupBy } from "../../../workflow/group-by.ts";

// 只有赠礼套组与称号前后缀缺少直接友邻引用，按表 631 的赠礼提示和表 566 复核。
const exclusiveSources = new Map<number, [number | null, number, number]>([
  [11, [43, 70050, 70051]],
  [12, [28, 70016, 70017]],
  [1008, [38, 70028, 70029]],
  [1009, [4, 70020, 70021]],
  [1010, [5, 70022, 70023]],
  [1011, [10, 70018, 70019]],
  [1013, [36, 70026, 70027]],
  [1015, [null, 70030, 70031]],
  [1017, [42, 70032, 70033]],
  [1018, [44, 70056, 70057]],
  [1019, [41, 70048, 70049]],
]);

function rewardEventSources(tables: Tables) {
  const events = tables.byId(420);
  const settings = groupBy(tables.rows(476), (row) => tables.uint(row, 1));
  const sources: EvidenceSource[] = [];
  for (const [id, level, type, rewardField] of [
    [6, neighborRewardLevels.inspoCard, "AFFAIR_NPC_DIY_CARD", null],
    [7, neighborRewardLevels.inspoCard, "AFFAIR_NPC_PRESENT_GIFT_TO_PLAYER", null],
    [16, neighborRewardLevels.recipe, "AFFAIR_NPC_FAVOR", 2],
    [17, neighborRewardLevels.clothing, "AFFAIR_NPC_FAVOR", 1],
  ] as const) {
    const event = events.get(id);
    assert.ok(event && tables.string(event, 8) === type, `请复核友邻事件 ${id}`);
    assert.equal(tables.uint(event, 2), level, `友邻事件 ${id} 的亲密度要求变化`);
    sources.push(fieldSource(event, [0, 2, 8]));
    // 表 476 的默认奖励类型指向表 511 的服饰或秘方，区别于通用菜谱奖池。
    if (rewardField === null) continue;
    const rows = settings.get(id);
    const row = rows?.[0];
    assert.ok(row && rows.length === 1 && !tables.uint(row, 0) && !tables.uint(row, 3));
    assert.equal(tables.uint(row, 6), rewardField, `请复核友邻事件 ${id} 的奖励类型`);
    sources.push(fieldSource(row, [0, 1, 3, 6]));
  }
  return sources;
}

function createBondGiftReader(tables: Tables, catalog: CatalogObservation) {
  const events = rewardEventSources(tables);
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
    sources.push(...events, fieldSource(gift, [0, 1, 2]), fieldSource(recipe, [0, 44]));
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
) {
  const rows = groupBy(tables.rows(698), (row) => tables.uint(row, 1));
  const ui = groupBy(tables.rows(profile.roots.ui), (row) => tables.id(row));
  const hints = tables.byId(profile.roots.acquisitionHints);
  const readBondGifts = createBondGiftReader(tables, catalog);
  const titles = new Map(tables.rows(566).map((row) => [tables.uint(row, 1), row]));
  const titleUnlocks = tables
    .rows(profile.roots.neighborUnlocks)
    .filter((row) => tables.id(row) === neighborRewardLevels.title && !tables.uint(row, 1));
  const [titleUnlock] = titleUnlocks;
  assert.ok(
    titleUnlock && titleUnlocks.length === 1 && tables.text(titleUnlock, 3) === "专属称号",
    "请复核亲密度称号等级",
  );
  const seen = new Set<number>();
  return neighborAllowlist.map(({ id, name }) => {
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
    const mapping = exclusiveSources.get(id);
    assert.ok(mapping, `请复核友邻专属奖励 ${id}`);
    const [furnitureCollectionId, prefix, suffix] = mapping;
    const sources: EvidenceSource[] = [fieldSource(titleUnlock, [0, 1, 3])];
    function checkHint(itemId: number, expected: string) {
      const display = ui.get(itemId)?.[0];
      assert.ok(display);
      const hint = (tables.vector(display, 2) ?? [])
        .map((key) => hints.get(key))
        .find((row) => tables.text(row, 1)?.includes(expected));
      assert.ok(hint, `请复核 ${name} 的奖励来源 ${itemId}`);
      sources.push(fieldSource(display, [0, 2]), fieldSource(hint, [0, 1]));
    }
    const { recipeItemId, clothingItemIds } = readBondGifts(id, name, sources);
    if (furnitureCollectionId) checkHint(furnitureCollectionId, `${name}赠礼`);
    if (recipeItemId) checkHint(recipeItemId, `${name}友邻事件`);
    for (const itemId of clothingItemIds) checkHint(itemId, "亲密度事项");
    const titleIds = [prefix, suffix];
    titleIds.forEach((itemId, index) => {
      const title = titles.get(itemId);
      assert.ok(
        title &&
          tables.uint(title, 3, 0) === index &&
          tables.text(title, 7)?.includes(`亲密度等级${neighborRewardLevels.title}级`),
        `请复核 ${name} 的专属称号 ${itemId}`,
      );
      if (!index) assert.ok(tables.text(title, 6)?.includes(name));
      sources.push(fieldSource(title, [1, 3, 6, 7]));
      rewards.amount(itemId, 1);
    });
    for (const key of [furnitureCollectionId, recipeItemId, ...titleIds, ...clothingItemIds]) {
      if (!key) continue;
      assert.ok(!seen.has(key), `重复的友邻专属奖励 ${key}`);
      seen.add(key);
    }
    const exclusiveRewards: ExclusiveRewards = {
      furnitureCollectionId,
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
}

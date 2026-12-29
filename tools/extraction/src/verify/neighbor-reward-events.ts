import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { NeighborRewardEvent } from "@loomix/schema/neighbors";
import type { EvidenceSource, FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { groupBy } from "../workflow/group-by.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

// 从奖品反查所有事件，独立发现新增奖组或共用类型下的其他赠礼。
export function verifyNeighborRewardEvents(
  { catalog, neighbors: { neighbors, commonUnlocks, rewardEvents } }: Dataset,
  tables: Tables,
  proofs: readonly FieldProvenance[],
) {
  const itemRows = tables.byId(327);
  const owners = new Set(neighbors.map((n) => n.id));
  const groups = groupBy(tables.rows(575), (row) => tables.id(row));
  const settings = tables.rows(476);
  const cards = settings.filter((row) =>
    groups
      .get(tables.uint(row, 3, 0))
      ?.some((award) => tables.uint(itemRows.get(tables.uint(award, 2)), 2) === 19),
  );
  assert.ok(!cards.some((row) => !tables.uint(row, 0)), "通用事件奖组出现创想卡，请复核友邻范围");
  const relevant = [
    ...cards.filter((row) => owners.has(tables.uint(row, 0, 0))),
    ...settings.filter((row) => tables.uint(row, 6)),
  ];
  const events = tables.byId(420);
  const expected: NeighborRewardEvent[] = [];
  const cardEventIds: number[] = [];
  for (const [id, rows] of groupBy(relevant, (row) => tables.uint(row, 1, 0))) {
    const event = events.get(id);
    const minBondLevel = tables.uint(event, 2);
    assert.ok(event && minBondLevel, `友邻奖励事件 ${id} 无亲密度配置`);
    const field = tables.uint(rows[0], 6);
    let kind: NeighborRewardEvent["kind"];
    if (field) {
      assert.equal(tables.string(event, 8), "AFFAIR_NPC_FAVOR");
      assert.ok(rows.length === 1 && !tables.uint(rows[0], 0) && !tables.uint(rows[0], 3));
      assert.ok(field === 1 || field === 2);
      kind = field === 2 ? "recipe" : "clothing";
    } else {
      kind = "inspoCard";
      cardEventIds.push(id);
    }
    expected.push({ id, minBondLevel, kind });
    verifyFieldSources(proofs, "neighbors.rewardEvents", id, "$", [
      fieldSource(event, [0, 2, 8]),
      ...rows.map((row) => fieldSource(row, [0, 1, 3, 6])),
    ]);
  }
  assert.deepEqual(
    rewardEvents,
    expected.sort((a, b) => a.id - b.id),
    "友邻专属奖励事件和亲密度条件",
  );

  const titleUnlocks = commonUnlocks.filter((unlock) => unlock.unlocksExclusiveTitles);
  assert.equal(titleUnlocks.length, 1, "友邻专属称号须有唯一共通解锁");
  const titles = groupBy(tables.rows(566), (row) => tables.uint(row, 1));
  const displays = groupBy(tables.rows(334), (row) => tables.id(row));
  const hints = tables.byId(631);
  for (const { id, name, exclusiveRewards: rewards } of neighbors) {
    assert.ok(rewards, `友邻 ${id} 缺少专属奖励`);
    const sets = catalog.collections.filter(
      (set) =>
        set.memberKind === "furniture" &&
        displays
          .get(set.id)
          ?.some((display) =>
            tables
              .vector(display, 2)
              ?.some((key) => tables.text(hints.get(key), 1) === `${name}赠礼获得`),
          ),
    );
    assert.deepEqual(
      sets.map((set) => set.id),
      rewards.furnitureCollectionId === null ? [] : [rewards.furnitureCollectionId],
      `友邻 ${id} 的陪伴赠礼套组`,
    );

    const entries = cards.filter((row) => tables.uint(row, 0) === id);
    const sources: EvidenceSource[] = entries.map((row) => fieldSource(row, [0, 1, 3, 6]));
    if (!entries.length) {
      assert.deepEqual(rewards.inspoCardIds, []);
      sources.push({ kind: "tableScan", file: "prepared/ed.obb", table: 476 });
    } else {
      assert.deepEqual(
        entries.map((entry) => tables.uint(entry, 1, 0)).sort((a, b) => a - b),
        [...cardEventIds].sort((a, b) => a - b),
      );
      assert.equal(
        new Set(entries.map((row) => tables.uint(row, 3))).size,
        1,
        `友邻 ${id} 的创想卡事件已分池`,
      );
      for (const row of entries) {
        const pool = groups.get(tables.uint(row, 3, 0))!;
        const cardIds = pool.map((award) => tables.uint(award, 2, 0)).sort((a, b) => a - b);
        assert.deepEqual(rewards.inspoCardIds, cardIds, `友邻 ${id} 的创想卡事件奖组`);
        sources.push(...pool.map((award) => fieldSource(award, [0, 1, 2, 3, 4, 5])));
      }
    }
    verifyFieldSources(proofs, "neighbors.neighbors", id, "exclusiveRewards.inspoCardIds", sources);

    assert.equal(rewards.titleIds.length, 2, `友邻 ${id} 的称号前后缀`);
    const parts = rewards.titleIds.map((partId, index) => {
      const matches = titles.get(partId);
      assert.equal(matches?.length, 1);
      const row = matches![0]!;
      const level = /^友邻亲密度等级([1-9]\d*)级后获得。$/u.exec(tables.text(row, 7) ?? "");
      assert.equal(Number(level?.[1]), titleUnlocks[0]!.unlockLevel, `称号 ${partId} 的亲密度条件`);
      assert.equal(tables.uint(row, 3, 0), index);
      return row;
    });
    assert.equal(tables.text(parts[0], 6), `${name}的`);
    assert.equal(tables.id(parts[1]), tables.id(parts[0]) + 1, `请复核 ${name} 的称号配对`);
  }
}

// 从套组成员逐件反查卡片和提示，检测整个奖组同时漏掉同一张卡的情况。
// 提示与奖组是两份独立事实。差异变化时停止验收，不能按提示增删奖品。
export function verifyCompanionCardCoverage(
  { catalog, neighbors: { neighbors } }: Dataset,
  tables: Tables,
  expectedDifferences: typeof profile.expectedNeighborCardHintDifferences,
) {
  const recipes = groupBy(tables.rows(580), (row) => tables.uint(row, 1));
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const sets = catalog.collections.filter((set) => set.memberKind === "furniture");
  const differences: typeof expectedDifferences = [];
  for (const { id, name, exclusiveRewards: rewards } of neighbors) {
    if (!rewards?.furnitureCollectionId) continue;
    const set = sets.find((entry) => entry.id === rewards.furnitureCollectionId);
    assert.ok(set?.memberIds?.length);
    const remaining = new Set(rewards.inspoCardIds);
    for (const member of set.memberIds) {
      assert.equal(
        sets.filter((entry) => entry.memberIds?.includes(member)).length,
        1,
        `陪伴赠礼家具 ${member} 跨套组`,
      );
      const rows = recipes.get(member);
      assert.ok(rows?.length, `陪伴赠礼家具 ${member} 缺少创想卡配方`);
      for (const row of rows) {
        const cardId = tables.id(row);
        const card = items.get(cardId);
        assert.ok(
          card?.kind === "inspoCard" && card.craftingRecipe.productItemId === member,
          `陪伴赠礼创想卡 ${cardId} 遗漏或成品不符`,
        );
        const hints = card.acquisitionHints ?? [];
        if (!remaining.delete(cardId)) {
          assert.ok(
            hints.length === 1 && hints[0]!.label === `${name}相关装修备忘事项获得`,
            `请复核友邻 ${id} 的事件奖组是否缺少创想卡 ${cardId}`,
          );
        } else if (hints.length !== 1 || hints[0]!.label !== `${name}友邻事件获得`) {
          differences.push({
            neighborId: id,
            cardId,
            sourceIds: hints.map(({ sourceId }) => sourceId),
          });
        }
      }
    }
    assert.equal(remaining.size, 0, `友邻 ${id} 的事件含套组外创想卡`);
  }
  assert.deepEqual(
    differences.sort((a, b) => a.cardId - b.cardId),
    expectedDifferences,
    "请复核友邻事件创想卡的奖组和获取提示差异",
  );
}

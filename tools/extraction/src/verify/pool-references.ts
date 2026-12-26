import assert from "node:assert/strict";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import { profile } from "../profile.ts";

const { roots } = profile;

function verifyEcology({ ecology, references }: RandomPoolRecords, tables: Tables) {
  const rules = tables.rows(roots.ecologyRules);
  const selections = tables.rows(roots.ecologySelections);
  const fields = [0, 2, 3, 4, 8, 9, 18, 19, 20, 21, 22, 23];
  assert.deepEqual(
    ecology.rules.map((rule) => [
      rule.source,
      rule.id,
      rule.sourceType,
      rule.action,
      rule.entityType,
      rule.condition,
      rule.weather,
      rule.field18,
      rule.field19,
      rule.field20,
      rule.season,
      rule.field22,
      rule.field23,
    ]),
    rules.map((row) => [
      fieldSource(row, fields),
      tables.id(row),
      ...[2, 3, 4, 8, 9].map((field) => tables.string(row, field)),
      tables.uint(row, 18),
      tables.uint(row, 19),
      tables.byte(row, 20),
      tables.string(row, 21),
      tables.uint(row, 22),
      tables.string(row, 23),
    ]),
    "生态刷新规则与条件",
  );
  assert.deepEqual(
    ecology.mappings.map(({ source, ruleId, selectionId, selector }) => [
      source,
      ruleId,
      selectionId,
      selector,
    ]),
    tables
      .rows(roots.ecologyMappings)
      .map((row) => [
        fieldSource(row, [0, 1, 2]),
        tables.id(row),
        tables.uint(row, 1),
        tables.uint(row, 2),
      ]),
    "生态刷新规则的选择配置",
  );
  for (const field of [2, 3]) {
    const actual = references.flatMap((ref) =>
      ref.kind === "ecology" && ref.poolField === field
        ? [[ref.source, ref.selectionId, ref.variant, ref.poolId]]
        : [],
    );
    assert.deepEqual(
      actual,
      selections.map((row) => [
        fieldSource(row, [0, 1, field]),
        tables.id(row),
        tables.uint(row, 1),
        tables.uint(row, field),
      ]),
      `生态选择配置的池字段 ${field}`,
    );
  }
  assert.deepEqual(
    references
      .filter((ref) => ref.kind === "digging")
      .map((ref) => [ref.source, ref.ruleId, String(ref.poolId)]),
    rules
      .filter((row) => tables.string(row, 4) === "ID_TYPE_PROP_PIT")
      .map((row) => [fieldSource(row, [0, 4, 24]), tables.id(row), tables.string(row, 24)]),
    "土坑奖励池",
  );
  assert.deepEqual(
    references
      .filter((ref) => ref.kind === "cropPest")
      .map((ref) => [ref.source, ref.configId, ref.poolId]),
    tables
      .rows(roots.cropPests)
      .map((row) => [fieldSource(row, [0, 2]), tables.id(row), tables.uint(row, 2)]),
    "作物害虫池",
  );
}

function verifyHangouts({ references, treasureGifts }: RandomPoolRecords, tables: Tables) {
  const rows = tables.rows(roots.neighborHangouts);
  const catches = rows.filter(
    (row) => tables.string(row, 1) === "NPC_HANGOUT_GAME_TYPE_CREATURE_CATCH",
  );
  const gifts = rows.filter((row) => tables.string(row, 1) === "NPC_HANGOUT_GAME_TYPE_TREASURE");
  const outcomes = references.filter((ref) => ref.kind === "hangout");
  assert.equal(outcomes.length, catches.length * 3, "友邻小游戏胜负平奖励完整");
  for (const row of catches) {
    const gameId = tables.id(row);
    const raw: Record<string, unknown> = JSON.parse(tables.string(row, 4)!);
    const activity = Object.keys(raw).filter((key) => key.startsWith("rank_limit_"));
    const rewards = outcomes.filter((ref) => ref.gameId === gameId);
    assert.equal(rewards.length, 3);
    for (const reward of rewards) {
      assert.deepEqual(reward.source, fieldSource(row, [0, 1, 4]));
      assert.deepEqual(
        activity,
        [`rank_limit_${reward.activity}`],
        `友邻小游戏 ${gameId} 捕获类型`,
      );
    }
    assert.deepEqual(
      Object.fromEntries(rewards.map((ref) => [ref.outcome, ref.poolId])),
      { win: raw.win_pool_id, lose: raw.lose_pool_id, draw: raw.draw_pool_id },
      `友邻小游戏 ${gameId} 胜负平奖励池`,
    );
  }
  assert.deepEqual(
    treasureGifts.map(({ source, gameId, itemId, quantity }) => [source, gameId, itemId, quantity]),
    gifts.map((row) => {
      const raw: Record<string, unknown> = JSON.parse(tables.string(row, 4)!);
      return [
        fieldSource(row, [0, 1, 4]),
        tables.id(row),
        raw.gift_box_item_id,
        raw.gift_box_count,
      ];
    }),
    "挖宝直接交付的礼盒",
  );
}

export function verifyPoolReferences(
  records: RandomPoolRecords,
  tables: Tables,
  plants: ReadonlySet<number>,
) {
  verifyEcology(records, tables);
  verifyHangouts(records, tables);
  const { references } = records;
  assert.deepEqual(
    references
      .filter((ref) => ref.kind === "starsea")
      .map((ref) => [
        ref.source,
        ref.profileId,
        ref.field1,
        ref.field2,
        `${ref.label}:${ref.poolId}`,
      ]),
    tables.rows(profile.starsea.resourceProfiles).flatMap((row) =>
      tables
        .string(row, 3)!
        .split(",")
        .map((pair) => [
          fieldSource(row, [0, 1, 2, 3]),
          tables.id(row),
          tables.uint(row, 1),
          tables.uint(row, 2),
          pair.trim(),
        ]),
    ),
    "星海资源配置和标签",
  );
  for (const [kind, root, field, count] of [
    ["felling", roots.treeGrowth, 5, 6],
    ["mining", roots.mineralDrops, 4, 5],
  ] as const) {
    const rows = tables
      .rows(root)
      .filter(
        (row) =>
          tables.uint(row, field) !== null && (kind !== "felling" || plants.has(tables.id(row))),
      );
    assert.deepEqual(
      references.flatMap((ref) =>
        ref.kind === kind ? [[ref.source, ref.itemId, ref.poolId, ref.gatherCount]] : [],
      ),
      rows.map((row) => [
        fieldSource(row, [0, field, count]),
        tables.id(row),
        tables.uint(row, field),
        tables.uint(row, count),
      ]),
      `采集产物引用 ${kind}`,
    );
  }
  assert.deepEqual(
    references
      .filter((ref) => ref.kind === "scene")
      .map((ref) => [ref.source, ref.itemId, ref.actionCode, String(ref.poolId)]),
    tables
      .rows(roots.sceneRewards)
      .map((row) => [
        fieldSource(row, [0, 2, 3]),
        tables.id(row),
        tables.uint(row, 2),
        tables.string(row, 3),
      ]),
    "场景交互奖励池",
  );
  const random = "ITEM_USE_EFFECT_OPEN_RANDOM_BOX";
  const choice = "ITEM_USE_EFFECT_OPEN_N_CHOOSE_K_BOX";
  assert.deepEqual(
    references
      .filter((ref) => ref.kind === "choiceBox" || ref.kind === "randomBox")
      .map((ref) =>
        ref.kind === "choiceBox"
          ? [ref.source, ref.itemId, choice, `${ref.poolId},${ref.chooseCount}`]
          : [ref.source, ref.itemId, random, String(ref.poolId)],
      ),
    tables
      .rows(roots.itemUses)
      .filter((row) => [random, choice].includes(tables.string(row, 1)!))
      .map((row) => [
        fieldSource(row, [0, 1, 2]),
        tables.id(row),
        tables.string(row, 1),
        tables.string(row, 2),
      ]),
    "礼盒使用效果、随机池与可选数量",
  );
}

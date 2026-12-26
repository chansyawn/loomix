import assert from "node:assert/strict";
import type { Gathering, GatheringReward } from "@loomix/schema/catalog";
import { profile } from "../../../profile.ts";
import type { EvidenceSource, FieldEvidence } from "../../evidence/domain-schema.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { RandomPool, RandomPoolRecords } from "../random-pools/model.ts";
import { simpleEntry } from "../random-pools/rewards.ts";
import type { ContentContext } from "./context.ts";
import type { DiggingRule } from "./digging.ts";

// 生成矿点的池只用来确认矿点身份，不能拿它的权重计算敲矿掉落。
function mineralSpawns(
  { references, ecology }: RandomPoolRecords,
  pools: ReadonlyMap<number, RandomPool>,
) {
  const rules = new Map(
    ecology.rules
      .filter(
        (rule) => rule.entityType === "ID_TYPE_STONE" && rule.action === "ECOLOGY_ACTION_SPAWN",
      )
      .map((rule) => [rule.id, rule]),
  );
  const selections = new Map<number, EvidenceSource[]>();
  for (const mapping of ecology.mappings) {
    const rule = rules.get(mapping.ruleId);
    if (rule) {
      const sources = selections.get(mapping.selectionId) ?? [];
      sources.push(rule.source, mapping.source);
      selections.set(mapping.selectionId, sources);
    }
  }
  const spawns = new Map<number, EvidenceSource[]>();
  for (const ref of references) {
    if (ref.kind !== "ecology" && ref.kind !== "starsea") continue;
    const chain = ref.kind === "ecology" ? selections.get(ref.selectionId) : [];
    if (!chain) continue;
    for (const entry of pools.get(ref.poolId)!.entries) {
      const sources = spawns.get(entry.itemId) ?? [];
      sources.push(...chain, ref.source, entry.source);
      spawns.set(entry.itemId, sources);
    }
  }
  return spawns;
}

function probabilityConfirmation(
  activity: Gathering["activity"],
  { entries }: RandomPool,
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  sources: EvidenceSource[],
): Gathering["probabilityConfirmation"] {
  if (entries.every(simpleEntry)) return { status: "confirmed" };
  const unresolved = { status: "unresolved", reason: "unknownDropRules" } as const;
  if (!entries.some(simpleEntry) || entries.some((entry) => entry.quantity !== 1))
    return unresolved;

  // 只解释已核对的单一标记组合，其他限制可能改变整组的候选范围。
  const type = profile.fields.items.type;
  const candidates = entries.map((entry) => {
    const row = main.get(entry.itemId)!;
    sources.push(fieldSource(row, [0, type]));
    return { entry, itemType: tables.uint(row, type) };
  });
  if (
    activity === "mining" &&
    candidates.every(
      ({ entry, itemType }) =>
        itemType === 8 &&
        (entry.field6 === null || entry.field6 === 1) &&
        simpleEntry({ ...entry, field6: null }),
    )
  )
    return { status: "inferred", reason: "mineralSpecialDrop" };

  if (
    activity === "felling" &&
    candidates.every(({ entry, itemType }) =>
      simpleEntry(entry)
        ? itemType === 8
        : itemType === 19 && entry.limitCode === 1 && simpleEntry({ ...entry, limitCode: null }),
    )
  ) {
    const limit = tables.byId(profile.roots.treeDrops).get(1);
    assert.ok(
      limit && tables.uint(limit, 1) === 2 && tables.uint(limit, 2) === 2,
      "伐木创想卡限制需复核",
    );
    sources.push(fieldSource(limit, [0, 1, 2]));
    return { status: "inferred", reason: "inspoCardLimit" };
  }
  return unresolved;
}

function gatheringRewards(pool: RandomPool, weighted: boolean): GatheringReward[] {
  const results = new Map<string, GatheringReward>();
  for (const { policy, itemId, quantity, weight } of pool.entries) {
    assert.ok(policy === 2 && quantity && weight, `采集池 ${pool.id} 的策略、数量或权重需复核`);
    // 同物不同数量仍是不同结果。存在未知条件时只保留可获得的物品与数量。
    const key = `${itemId}:${quantity}`;
    const existing = results.get(key);
    if (!existing) results.set(key, { itemId, quantity, weight: weighted ? weight : null });
    else if (existing.weight !== null) existing.weight += weight;
  }
  return [...results.values()];
}

export function readGathering(
  context: Pick<ContentContext, "tables" | "main" | "randomPools">,
  records: RandomPoolRecords,
  diggingRules: readonly DiggingRule[],
) {
  const { tables, main, randomPools } = context;
  const spawns = mineralSpawns(records, randomPools);
  const groups: Gathering[] = [];
  const proofs: FieldEvidence[] = [];
  for (const ref of records.references) {
    if (ref.kind !== "mining" && ref.kind !== "digging" && ref.kind !== "felling") continue;
    const sources: EvidenceSource[] = [ref.source];
    if (ref.kind === "mining") {
      const spawn = spawns.get(ref.itemId);
      if (!spawn) continue;
      const mineral = main.get(ref.itemId);
      const type = profile.fields.items.type;
      assert.ok(mineral && tables.uint(mineral, type) === 15, `矿点类型需复核 ${ref.itemId}`);
      sources.push(fieldSource(mineral, [0, type]), ...spawn);
    }
    if (ref.kind === "digging") {
      const rule = records.ecology.rules.find((entry) => entry.id === ref.ruleId);
      if (
        rule?.sourceType !== "ECOLOGY_SOURCE_MAIN_LAND_BURIED_PIT" ||
        rule.action !== "ECOLOGY_ACTION_SPAWN"
      )
        continue;
      sources.push(rule.source);
    }
    const pool = randomPools.get(ref.poolId);
    assert.ok(pool?.entries.length, `缺少采集奖励池 ${ref.poolId}`);
    const confirmation = probabilityConfirmation(ref.kind, pool, context, sources);
    const rewards = gatheringRewards(pool, confirmation.status !== "unresolved");
    const id = `${ref.kind}:${ref.kind === "digging" ? ref.ruleId : ref.itemId}`;
    const group = { id, probabilityConfirmation: confirmation, rewards };
    if (ref.kind === "digging") {
      const rule = diggingRules.find((entry) => entry.ruleId === ref.ruleId);
      assert.ok(
        rule && rule.poolId === ref.poolId,
        `土包规则 ${ref.ruleId} 的触发条件或奖励池需复核`,
      );
      groups.push({ ...group, activity: ref.kind, ruleId: ref.ruleId, trigger: rule.trigger });
      sources.push(...rule.sources);
    } else {
      groups.push({
        ...group,
        activity: ref.kind,
        itemId: ref.itemId,
        gatherCount: ref.gatherCount,
      });
    }
    proofs.push({
      entity: { collection: "catalog.gathering", id },
      fieldPath: "$",
      status: "confirmed",
      sources: [...sources, ...pool.entries.map((entry) => entry.source)],
      ruleId: "client.gathering.rewards",
      reasonCode: null,
    });
  }
  return { groups, proofs };
}

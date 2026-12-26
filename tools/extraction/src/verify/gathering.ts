import assert from "node:assert/strict";
import type { Gathering } from "@loomix/schema/catalog";
import type { EvidenceSource, FieldEvidence } from "../extraction/evidence/domain-schema.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

// 随机池记录已独立回查冻结表。反向从矿点追溯每条可达的生成路径。
function mineralSources(id: number, { pools, ecology, references }: RandomPoolRecords) {
  const sources: EvidenceSource[] = [];
  for (const pool of pools) {
    const entries = pool.entries.filter((entry) => entry.itemId === id);
    if (!entries.length) continue;
    for (const ref of references) {
      if (ref.poolId !== pool.id) continue;
      if (ref.kind === "starsea") sources.push(ref.source, ...entries.map((entry) => entry.source));
      if (ref.kind !== "ecology") continue;
      for (const mapping of ecology.mappings) {
        if (mapping.selectionId !== ref.selectionId) continue;
        const rule = ecology.rules.find((rule) => rule.id === mapping.ruleId);
        if (rule?.entityType === "ID_TYPE_STONE" && rule.action === "ECOLOGY_ACTION_SPAWN")
          sources.push(
            rule.source,
            mapping.source,
            ref.source,
            ...entries.map((entry) => entry.source),
          );
      }
    }
  }
  return sources;
}

export function verifyGathering(
  groups: readonly Gathering[],
  records: RandomPoolRecords,
  evidence: readonly FieldEvidence[],
  tables: Tables,
) {
  const targets = new Set<string>();
  const main = tables.byId(profile.roots.items);
  for (const ref of records.references) {
    if (ref.kind !== "mining" && ref.kind !== "felling" && ref.kind !== "digging") continue;
    const sources: EvidenceSource[] = [ref.source];
    if (ref.kind === "mining") {
      const paths = mineralSources(ref.itemId, records);
      if (!paths.length) continue;
      const row = main.get(ref.itemId)!;
      assert.equal(tables.uint(row, 2), 15);
      sources.push(fieldSource(row, [0, 2]), ...paths);
    }
    if (ref.kind === "digging") {
      const rule = records.ecology.rules.find((rule) => rule.id === ref.ruleId)!;
      if (
        rule.sourceType !== "ECOLOGY_SOURCE_MAIN_LAND_BURIED_PIT" ||
        rule.action !== "ECOLOGY_ACTION_SPAWN"
      )
        continue;
      assert.equal(rule.entityType, "ID_TYPE_PROP_PIT");
      sources.push(rule.source);
    }
    const group = groups.find((group) =>
      group.activity === "digging"
        ? ref.kind === "digging" && group.ruleId === ref.ruleId
        : group.activity === ref.kind && group.itemId === ref.itemId,
    );
    assert.ok(group, `缺少采集来源 ${ref.kind}:${ref.poolId}`);
    assert.ok(!targets.has(group.id), `重复采集来源 ${group.id}`);
    targets.add(group.id);
    const entries = records.pools.find((pool) => pool.id === ref.poolId)!.entries;
    const limited = entries.some(
      ({
        policy: _policy,
        quantity: _quantity,
        itemId: _itemId,
        weight: _weight,
        source: _source,
        label: _label,
        ...fields
      }) => Object.values(fields).some((value) => value !== null),
    );
    const remaining = new Set(entries);
    for (const reward of group.rewards) {
      const matches = [...remaining].filter(
        (entry) => entry.itemId === reward.itemId && entry.quantity === reward.quantity,
      );
      assert.ok(matches.length && matches.every((entry) => entry.policy === 2 && entry.weight));
      for (const entry of matches) remaining.delete(entry);
      assert.equal(
        reward.weight,
        limited ? null : matches.reduce((sum, entry) => sum + entry.weight!, 0),
      );
    }
    assert.equal(remaining.size, 0, `采集奖励不完整 ${group.id}`);
    verifyFieldSources(evidence, "catalog.gathering", group.id, "$", [
      ...sources,
      ...entries.map((entry) => entry.source),
    ]);
  }
  assert.equal(groups.length, targets.size, "采集来源范围");
}

import assert from "node:assert/strict";
import type { Catalog } from "@loomix/schema/catalog";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import type { RandomPoolRecords } from "../extraction/source/random-pools/model.ts";
import type { DiscoveryEvidence } from "../extraction/source/vignettes/inputs.ts";
import { profile } from "../profile.ts";
import { verifyPoolReferences } from "./pool-references.ts";

function verifyEntries({ pools }: RandomPoolRecords, tables: Tables) {
  const rows = tables.rows(profile.roots.randomPools);
  const byId = new Map(pools.map((pool) => [pool.id, pool]));
  const positions = new Map<number, number>();
  const fields = [0, 1, 2, 4, 5, 6, 7, 9, 11, 12, 14, 15];
  // 按冻结表的顺序逐行消费，能发现同物品的重复行被合并或错配。
  for (const row of rows) {
    const id = tables.id(row);
    const position = positions.get(id) ?? 0;
    const entry = byId.get(id)?.entries[position];
    assert.ok(entry, `随机池 ${id} 缺少候选行 ${row.rowOffset}`);
    assert.deepEqual(entry.source, fieldSource(row, fields), `随机池 ${id} 候选行来源`);
    const actual = [
      id,
      entry.policy,
      entry.itemId,
      entry.quantity,
      entry.weight,
      entry.field6,
      entry.field7,
      entry.label,
      entry.trackerId,
      entry.tier,
      entry.field14,
      entry.limitCode,
    ];
    const expected = fields.map((field) =>
      field === 9 ? tables.string(row, field) : tables.uint(row, field),
    );
    assert.deepEqual(actual, expected, `随机池 ${id} 候选行 ${row.rowOffset} 的原始字段`);
    assert.ok(
      tables.fields(row).every((value, field) => value === null || fields.includes(field)),
      `随机池 ${id} 出现未读取的字段，请复核客户端配置`,
    );
    positions.set(id, position + 1);
  }
  assert.deepEqual(
    pools.map(({ id, entries }) => [id, entries.length]),
    [...positions].sort(([a], [b]) => a - b),
    "随机池及候选行数量",
  );
  return byId;
}

function verifyTargets(
  { items, trackers }: RandomPoolRecords,
  tables: Tables,
  conditions: Pick<DiscoveryEvidence, "tracker">,
) {
  const rows = tables.rows(profile.roots.randomPools);
  const itemIds = new Set(rows.map((row) => tables.uint(row, 2)));
  const trackerIds = new Set(rows.map((row) => tables.uint(row, 11)));
  trackerIds.delete(null);
  const main = tables.byId(profile.roots.items);
  for (const item of items) {
    const row = main.get(item.id);
    assert.ok(row && itemIds.delete(item.id), `无效或重复的随机池候选物品 ${item.id}`);
    assert.equal(item.name, tables.text(row, 1), `随机池候选物品 ${item.id} 名称`);
    assert.deepEqual(item.source, fieldSource(row, [0, 1]));
  }
  assert.equal(itemIds.size, 0, "随机池候选物品缺失");
  for (const { id, condition, source } of trackers) {
    assert.ok(trackerIds.delete(id), `无效或重复的随机池追踪器 ${id}`);
    assert.deepEqual(
      { condition, source },
      conditions.tracker(id),
      `随机池追踪器 ${id} 的条件与来源`,
    );
  }
  assert.equal(trackerIds.size, 0, "随机池条件追踪器缺失");
}

export function verifyRandomPools(
  records: RandomPoolRecords,
  tables: Tables,
  catalog: Pick<Catalog, "items">,
  conditions: Pick<DiscoveryEvidence, "tracker">,
) {
  const pools = verifyEntries(records, tables);
  verifyTargets(records, tables, conditions);
  const plants = new Set(catalog.items.filter(({ kind }) => kind === "plant").map(({ id }) => id));
  verifyPoolReferences(records, tables, plants);

  const mapped = new Set(records.ecology.mappings.map(({ selectionId }) => selectionId));
  const candidates = new Set<number>();
  for (const ref of records.references) {
    const pool = pools.get(ref.poolId);
    assert.ok(pool, `${ref.kind} 的随机池 ${ref.poolId} 缺失`);
    if (ref.kind === "ecology" && !mapped.has(ref.selectionId)) continue;
    if (ref.kind === "ecology" || ref.kind === "cropPest" || ref.kind === "starsea") {
      for (const { itemId } of pool.entries) candidates.add(itemId);
    }
  }
  const missing = catalog.items
    .filter((item) => item.kind === "creature" && !candidates.has(item.id))
    .map(({ id }) => id);
  assert.deepEqual(missing, [], "图鉴生物缺少生态刷新、作物害虫或星海资源的候选来源，请复核");
}

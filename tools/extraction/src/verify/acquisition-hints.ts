import assert from "node:assert/strict";
import { acquisitionHintIds, type Catalog } from "@loomix/schema/catalog";
import { acquisitionHintIndex } from "../extraction/assemble/acquisition-hints.ts";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import type { AcquisitionHints } from "../extraction/source/catalog/acquisition-hints.ts";
import { readAcquisitionHints } from "../extraction/source/catalog/acquisition-hints.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { profile } from "../profile.ts";
import { verifyFieldSources } from "./evidence.ts";

export function verifyAcquisitionHints(records: AcquisitionHints, tables: Tables): void {
  const { ui, acquisitionHints } = profile.roots;
  const displayRows = new Map(tables.rows(ui).map((row) => [row.rowOffset, row]));
  const hintRows = new Map(tables.rows(acquisitionHints).map((row) => [row.rowOffset, row]));
  assert.equal(
    new Set(records.displayRows.map(({ source }) => source.rowOffset)).size,
    displayRows.size,
  );
  assert.equal(
    new Set(records.hintRows.map(({ sources }) => sources[0]?.rowOffset)).size,
    hintRows.size,
  );
  for (const { id, sourceIds, source } of records.displayRows) {
    const row = displayRows.get(source.rowOffset);
    assert.ok(row && source.table === ui && source.row === id && tables.id(row) === id);
    assert.deepEqual(source.fields, [0, 2]);
    assert.deepEqual(sourceIds, tables.vector(row, 2), `Acquisition hint references ${id}`);
  }
  for (const hint of records.hintRows) {
    const source = hint.sources[0]!;
    const row = hintRows.get(source.rowOffset);
    assert.ok(row && source.table === acquisitionHints && source.row === hint.sourceId);
    assert.deepEqual(source.fields, [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(
      [
        hint.sourceId,
        hint.textKey,
        hint.actionText,
        hint.actionCode,
        hint.systemJump,
        hint.openStateCfgId,
      ],
      [
        tables.id(row),
        tables.uint(row, 1),
        tables.string(row, 2),
        ...[3, 4, 5].map((field) => tables.uint(row, field)),
      ],
      `Acquisition hint fields ${hint.sourceId}`,
    );
    const text = hint.textKey === null ? undefined : tables.textmap[hint.textKey];
    assert.equal(hint.label, text?.nameZh ?? null, `Acquisition hint text ${hint.sourceId}`);
    assert.deepEqual(
      hint.sources.slice(1),
      text?.nameZh
        ? [
            {
              file: "prepared/ed.obb",
              table: 1,
              row: hint.textKey,
              rowOffset: text.rowOffset,
              fields: [1],
            },
          ]
        : [],
    );
  }
}

// 不同定义可能同文。跨玩法使用的 ID 和原始文本键应一起复核。
const knownHints = {
  shovel: [180227228, "铲子挖取获得"],
  lucaTree: [180227234, "露卡树养成"],
  felling: [180227258, "伐木"],
  mining: [180227265, "敲矿"],
  mound: [180227289, "推荐：挖掘土包可能获得"],
  collectionReward: [180227354, "万象收藏奖励"],
  neighborEvent: [180227390, "完成友邻事件"],
  bondTasks: [180227414, "完成友邻亲密度事项"],
  neighborKeepsake: [180227446, "友邻纪念礼获得"],
  wonderKeepsake: [180227449, "星铃兑换奇遇纪念礼获得"],
} satisfies Record<keyof typeof acquisitionHintIds, [number, string]>;

export function verifyPublishedAcquisitionHints(
  catalog: Catalog,
  fields: readonly FieldProvenance[],
  tables: Tables,
): void {
  const displayRows = tables.rows(profile.roots.ui);
  const displays = new Map<number, typeof displayRows>();
  for (const row of displayRows) {
    const id = tables.id(row);
    const rows = displays.get(id) ?? [];
    rows.push(row);
    displays.set(id, rows);
  }
  const definitions = tables.byId(profile.roots.acquisitionHints);
  for (const name of Object.keys(acquisitionHintIds) as (keyof typeof acquisitionHintIds)[]) {
    const sourceId = acquisitionHintIds[name];
    const row = definitions.get(sourceId);
    assert.deepEqual(
      [tables.uint(row, 1), tables.text(row, 1)],
      knownHints[name],
      `请复核获取提示 ${sourceId} / ${name}`,
    );
  }
  const expectedEvidence = acquisitionHintIndex(readAcquisitionHints(tables));
  const proofs = new Map<string, FieldProvenance>();
  for (const field of fields) {
    if (field.fieldPath !== "acquisitionHints") continue;
    const key = `${field.entity.collection}:${field.entity.id}`;
    assert.ok(!proofs.has(key), `Duplicate acquisition hint evidence ${key}`);
    proofs.set(key, field);
  }
  for (const [collection, entries] of [
    ["catalog.items", catalog.items],
    ["catalog.collections", catalog.collections],
  ] as const) {
    for (const entry of entries) {
      const eligible =
        "kind" in entry
          ? entry.kind !== "reference"
          : entry.memberKind === "furniture" || entry.memberKind === "clothing";
      const key = `${collection}:${entry.id}`;
      const hints = "acquisitionHints" in entry ? entry.acquisitionHints : undefined;
      if (!eligible) {
        assert.equal(hints, undefined, key);
        assert.equal(proofs.has(key), false, key);
        continue;
      }
      const displaysForEntry = displays.get(entry.id) ?? [];
      if (!displaysForEntry.length) assert.equal(hints, null, key);
      for (const row of displaysForEntry) {
        const expected = [...new Set(tables.vector(row, 2))].flatMap((sourceId) => {
          if (sourceId === 0) return [];
          const definition = definitions.get(sourceId);
          assert.ok(definition, `Unknown acquisition hint ${sourceId} for ${key}`);
          const text = tables.text(definition, 1);
          return [{ sourceId, label: text?.trim() ? text : null }];
        });
        assert.deepEqual(hints, expected.length ? expected : null, key);
      }
      const { proof } = expectedEvidence({ collection, id: entry.id });
      const found = proofs.get(key);
      assert.ok(found, key);
      assert.equal(found.ruleId, proof.ruleId, key);
      verifyFieldSources(
        [found],
        collection,
        entry.id,
        proof.fieldPath,
        proof.sources,
        proof.status,
        proof.reasonCode,
      );
      proofs.delete(key);
    }
  }
  assert.equal(proofs.size, 0, "Unexpected acquisition hint evidence");
}

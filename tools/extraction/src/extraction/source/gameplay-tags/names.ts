import assert from "node:assert/strict";
import { groupBy } from "../../../workflow/group-by.ts";
import type { TagNode } from "../../types.ts";
import type { TagDisplay } from "../decode/bindata.ts";
import type { Tables } from "../decode/tables.ts";

export const handOrnamentsId = 1730872725;

export type TagNameResolution =
  | { source: "direct" | "trimmed" | "enum"; textId: string }
  | { source: "corrected"; textId: string; originalTextId: string }
  | { source: "conflict"; textId: null; candidate: string }
  | { source: "missing"; textId: null };

export function resolveTagNames(
  nodes: readonly TagNode[],
  display: TagDisplay,
  tables: Pick<Tables, "key">,
) {
  const enums = groupBy(nodes, (node) => node.EnumName);
  const declared = new Set(Object.values(display).map((entry) => entry.nameInGame?.textId?.trim()));
  function resolve(node: TagNode): TagNameResolution {
    const original = display[node.TagId]?.nameInGame?.textId;
    if (original && tables.key(original)) return { source: "direct", textId: original };
    const trimmed = original?.trim();
    if (trimmed && trimmed !== original && tables.key(trimmed))
      return { source: "trimmed", textId: trimmed };

    const name = node.EnumName;
    if (!name) return { source: "missing", textId: null };
    // 尺寸分支的文本键直接使用 FurnitureSize 枚举，其余分支只认标签专用前缀。
    const candidate = name === "FurnitureSize" ? name : `TagDisplayName_${name}`;
    if (!tables.key(candidate)) return { source: "missing", textId: null };
    if (enums.get(name)!.length !== 1 || declared.has(candidate))
      return { source: "conflict", textId: null, candidate };
    return { source: "enum", textId: candidate };
  }
  const names = new Map(nodes.map((node) => [node.TagId, resolve(node)]));
  // 客户端允许多个标签共用文本。只修正已核实误用了手持配饰文本键的手部饰品。
  const hand = names.get(handOrnamentsId);
  if (hand) {
    const textId = "TagDisplayName_HandOrnaments";
    const originalTextId = "TagDisplayName_HandHeld";
    if (hand.textId === textId) throw new Error("手部饰品已能按常规规则取名，请移除手部饰品修正");
    for (const [id, name, label, parent] of [
      [handOrnamentsId, "HandOrnaments", "手部饰品", 40001],
      [527973429, "HandHeld", "手持饰品", 40001],
      [1705670975, "Gloves", "手套", handOrnamentsId],
    ] as const) {
      const matches = enums.get(name);
      assert.deepEqual(
        matches?.map((t) => [t.TagId, t.TagName, t.ParentId]),
        [[id, label, parent]],
        `手部饰品修正需复核：${name} 身份或层级变化`,
      );
    }
    assert.deepEqual(
      Object.entries(display)
        .filter(([, entry]) => entry.nameInGame?.textId === originalTextId)
        .map(([id]) => Number(id))
        .sort((a, b) => a - b),
      [527973429, handOrnamentsId],
      "手部饰品修正需复核：手持配饰文本键的绑定范围变化",
    );
    assert.ok(!declared.has(textId), "手部饰品专用键已有其他引用，请复核修正");
    assert.equal(tables.key(originalTextId), "手持配饰", "手持配饰原文变化，请复核手部饰品修正");
    assert.equal(tables.key(textId), "手部饰品", "手部饰品专用文本变化，请复核修正");
    names.set(handOrnamentsId, { source: "corrected", textId, originalTextId });
  }
  return names;
}

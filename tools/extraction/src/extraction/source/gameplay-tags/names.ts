import { groupBy } from "../../../workflow/group-by.ts";
import type { TagNode } from "../../types.ts";
import type { TagDisplay } from "../decode/bindata.ts";
import type { Tables } from "../decode/tables.ts";

export type TagNameResolution =
  | { source: "direct" | "trimmed" | "enum"; textId: string }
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
  return new Map(nodes.map((node) => [node.TagId, resolve(node)]));
}

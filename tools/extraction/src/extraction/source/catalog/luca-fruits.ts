import assert from "node:assert/strict";
import { profile } from "../../../profile.ts";
import { fieldSource, textSource } from "../../evidence/table.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import type { ObservedItemOf, SourceProof } from "../../model.ts";
import { hashTextKey } from "../decode/tables.ts";
import type { imageCollector } from "../images.ts";
import type { ContentContext } from "./context.ts";
import { plainText, splitTags } from "./model.ts";
import { readRelatedItemDetails } from "./related-item-details.ts";

type Fruit = ObservedItemOf<"lucaFruit">;
// 表 369 的效果键与 370 的位置编号是两套枚举。按主表标签交叉复核。
const effects = new Map<string, [number, Fruit["position"], string]>([
  ["1", [1, "grass", "草地花纹"]],
  ["12", [1, "grass", "草地颜色"]],
  ["3", [2, "coast", "沙滩颜色"]],
  ["6", [2, "coast", "礁石颜色"]],
  ["2", [3, "river", "河流颜色"]],
  ["4", [4, "cliff", "山崖外观"]],
  ["7", [5, "sky", "天体装饰"]],
  ["9", [5, "sky", "星座装饰"]],
  ["10", [5, "sky", "云朵装饰"]],
]);
const sources = new Map<number, Fruit["source"]>([
  [1, "neighbor"],
  [2, "tree"],
  [3, "galaxy"],
  [4, "wonder"],
]);

export function readLucaFruits(
  { tables, main }: ContentContext,
  images: ReturnType<typeof imageCollector>,
  tagIds: (id: number) => number[],
) {
  const items: Fruit[] = [];
  const proofs: SourceProof[] = [];
  const positions = tables.byId(370);
  const rows = tables.rows(369);
  const displays = tables.byId(
    profile.roots.ui,
    undefined,
    new Set(rows.map((row) => tables.id(row))),
  );
  const ruleId = "client.catalog.luca_fruit";
  for (const row of rows) {
    const id = tables.id(row);
    const identity = main.get(id);
    const display = displays.get(id);
    const effect = effects.get(tables.string(row, 9) ?? "");
    const source = sources.get(tables.uint(row, 15, 0));
    assert.ok(identity && display && effect && source, `请复核露卡果实 ${id} 的身份、效果与来源`);
    const [positionId, position, tag] = effect;
    assert.ok(splitTags(tables.string(identity, 6)).includes(tag), `露卡果实标签变化 ${id}`);
    assert.equal(tables.uint(identity, 2), 59);
    assert.equal(tables.string(row, 2), String(id));
    const details = readRelatedItemDetails(tables, id, identity, [display], proofs, ruleId);
    assert.equal(plainText(tables.text(row, 1)), details.name);
    assert.equal(plainText(tables.text(row, 5)), details.description);
    const positionRow = positions.get(positionId);
    const positionName = plainText(tables.text(positionRow, 1));
    const key = tables.string(row, 11);
    const sourceHint = plainText(tables.key(key));
    assert.ok(
      positionRow && positionName && key && sourceHint && details.description,
      `露卡果实文本缺失 ${id}`,
    );
    const neighborId = source === "neighbor" ? tables.uint(row, 8) : null;
    const proof = (field: string, sources: EvidenceSource[]) =>
      proofs.push({
        owner: "item",
        id,
        field,
        sources,
        ruleId,
        ...(field === "neighborId" && neighborId === null
          ? { status: "absent" as const, reasonCode: "not_neighbor_source" }
          : { status: "confirmed" as const, reasonCode: null }),
      });
    proof("kind", [fieldSource(row, [0, 1, 2]), fieldSource(identity, [0, 1, 2])]);
    proof("description", [fieldSource(row, [5])]);
    proof("source", [fieldSource(row, [15])]);
    proof("sourceHint", [fieldSource(row, [11]), textSource(tables, hashTextKey(key), sourceHint)]);
    proof("neighborId", [fieldSource(row, [8, 15])]);
    proof("position", [
      fieldSource(row, [9]),
      fieldSource(identity, [6]),
      fieldSource(positionRow, [0]),
    ]);
    proof("positionName", [fieldSource(positionRow, [1])]);
    const preview = tables.string(row, 6);
    assert.ok(preview, `露卡果实预览缺失 ${id}`);
    // 星纹草地在本版多写了一位前缀。优先原路径，回退仍须由同目录唯一 Sprite 命中。
    const paths =
      id === 201000 && preview.includes("/2201000_")
        ? [preview, preview.replace("/2201000_", "/201000_")]
        : [preview];
    items.push({
      ...details,
      kind: "lucaFruit",
      tagIds: tagIds(id),
      position,
      positionName,
      source,
      sourceHint,
      neighborId,
      image: {
        use: images.configured(
          { kind: "item", id, field: "image" },
          tables.string(row, 4),
          "icon",
          [fieldSource(row, [4])],
          true,
          true,
        ),
      },
      preview: {
        use: images.configured(
          { kind: "item", id, field: "preview" },
          paths,
          "illustration",
          [fieldSource(row, [6])],
          true,
          true,
        ),
      },
    });
  }
  return { items, proofs };
}

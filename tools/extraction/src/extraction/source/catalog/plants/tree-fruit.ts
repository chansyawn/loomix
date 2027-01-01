import assert from "node:assert/strict";
import { profile } from "../../../../profile.ts";
import { fieldSource } from "../../../evidence/table.ts";
import type { SourceProof } from "../../../model.ts";
import type { ContentContext } from "../context.ts";

export function readTreeFruit(
  { tables, main }: Pick<ContentContext, "tables" | "main">,
  proofs: SourceProof[],
) {
  const table = profile.roots.treeGrowth;
  const trees = tables.byId(table);
  return (id: number) => {
    const tree = trees.get(id);
    const fruit = tables.uint(tree, 1);
    if (fruit !== null) assert.ok(main.has(fruit), `树木 ${id} 的果实物品不存在：${fruit}`);
    proofs.push({
      owner: "item",
      id,
      field: "fruitItemId",
      status: fruit === null ? "absent" : "confirmed",
      sources: tree
        ? [fieldSource(tree, [0, 1])]
        : [{ kind: "tableScan", file: "prepared/ed.obb", table }],
      ruleId: "client.catalog.fruitItemId",
      reasonCode: fruit === null ? "tree_fruit_not_configured" : null,
    });
    return fruit;
  };
}

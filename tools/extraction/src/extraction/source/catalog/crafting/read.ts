import type { CraftingRecipe } from "@loomix/schema/catalog";
import type { TableRow } from "../../../types.ts";
import type { Tables } from "../../decode/tables.ts";
import { tableSource } from "../collection/evidence.ts";
import { profile } from "../../../../profile.ts";

type CraftingContext = { tables: Tables };

export function readCraftingRecipes(
  { tables }: CraftingContext,
  furnitureIds: ReadonlySet<number>,
) {
  const main = tables.byId(profile.roots.items);
  const sets = tables.byId(profile.roots.inspoBoxes);
  const recipes: (CraftingRecipe & { id: number; inspoBoxId: number | null; row: TableRow })[] = [];
  const audit = [];
  const recipeRows = tables.byId(profile.roots.craftingRecipes);
  const slots = profile.fields.craftingMaterialSlots;
  const quantityField = profile.fields.craftingProductQuantity;
  for (const row of recipeRows.values()) {
    const id = tables.id(row);
    const productId = tables.uint(row, 1);
    const validCard = tables.uint(main.get(id), 2) === 19;
    const included = validCard && productId !== null && furnitureIds.has(productId);
    const source = tableSource(tables, row, [
      0,
      1,
      ...(quantityField === null ? [] : [quantityField]),
      3,
      9,
      ...slots.flatMap((field) => [field, field + 1]),
    ]);
    audit.push({
      id,
      productId,
      disposition: included ? "included" : validCard ? "outside_scope" : "orphan_card",
      source,
    });
    if (!included || productId === null) continue;
    const quantity = quantityField === null ? null : tables.uint(row, quantityField);
    if (quantityField !== null && quantity !== 1)
      throw new Error(
        `Unsupported crafting product quantity ${id}: table ${row.root}, field ${quantityField} = ${quantity ?? "missing"}`,
      );
    const materials = slots.flatMap((field) => {
      const itemId = tables.uint(row, field),
        quantity = tables.uint(row, field + 1);
      if (itemId === null && quantity === null) return [];
      if (!itemId || !quantity || !main.has(itemId))
        throw new Error(`Invalid crafting material ${id}.${field}`);
      return [{ itemId, quantity }];
    });
    if (new Set(materials.map((material) => material.itemId)).size !== materials.length)
      throw new Error(`Duplicate crafting material ${id}`);
    const inspoBoxId = tables.uint(row, 3);
    if (inspoBoxId !== null && !sets.has(inspoBoxId))
      throw new Error(`Unknown crafting collection ${id}:${inspoBoxId}`);
    recipes.push({
      id,
      productId,
      inspoBoxId,
      materials: materials.length ? materials : null,
      row,
    });
  }
  for (const row of main.values()) {
    const id = tables.id(row);
    if (tables.uint(row, 2) === 19 && !recipeRows.has(id))
      audit.push({
        id,
        productId: null,
        disposition: "no_recipe",
        source: tableSource(tables, row, [0, 2]),
      });
  }
  return { recipes: recipes.sort((a, b) => a.id - b.id), audit: audit.sort((a, b) => a.id - b.id) };
}

import type { SourceProof } from "../../model.ts";
import { cookwareRows, type CookingContext } from "./cooking.ts";
import { fieldSource, uintSource } from "../../evidence/table.ts";
import { localizedSources, tableSource, type CollectionSource } from "./collection/evidence.ts";
import type { ObservedCookingRecipe } from "../../schemas/observed.ts";
import { slotTagColumns } from "./recipes.ts";
import type { readCookingChanceSources } from "./cooking-chance.ts";
import { profile } from "../../../profile.ts";

// 证据挂在菜肴的内嵌字段上，与发布契约中 cookingRecipe 的位置一致。
const publishedFields = ["difficultyId", "difficulty", "unlockCondition", "tastes"] as const;
const asSource = ({ file, table, rowOffset, fields }: CollectionSource) => ({
  kind: "table" as const,
  file,
  table,
  rowOffset,
  fields,
});

export function cookingEvidence(
  context: CookingContext,
  recipes: ObservedCookingRecipe[],
  chance: ReturnType<typeof readCookingChanceSources>,
): SourceProof[] {
  return recipes.flatMap((recipe) => {
    const fields = profile.fields.recipes;
    const row = context.recipesByProduct.get(recipe.dishId)!;
    const difficulty = context.vocabulary.difficulties.get(context.tables.uint(row, 2));
    const cookwareCode = context.tables.uint(row, fields.cookware);
    const cookware = cookwareRows(context, cookwareCode);
    const sources = [
      tableSource(context.tables, row, [0, 2, 4, fields.tastes, fields.cookware]),
      ...(difficulty
        ? [
            tableSource(context.tables, difficulty, [0, 2]),
            ...localizedSources(context.tables, difficulty, [1]),
          ]
        : []),
      ...cookware.map((entry) => tableSource(context.tables, entry, [1, 2])),
    ].map(asSource);
    const proof = (
      field: string,
      sources: SourceProof["sources"],
      present: boolean,
    ): SourceProof => ({
      owner: "item",
      id: recipe.dishId,
      field: `cookingRecipe.${field}`,
      sources,
      status: present ? "confirmed" : "absent",
      ruleId: "client.cooking.config",
      reasonCode: present ? null : "cooking_field_not_configured",
    });
    const chanceEntry = chance.byProduct.get(recipe.dishId);
    const cookwareSources: SourceProof["sources"] = [
      uintSource(row, fields.cookware, cookwareCode),
      ...cookware.map((entry) => fieldSource(entry, [1, 2])),
    ];
    if (cookwareCode !== null && !cookware.length)
      cookwareSources.push({
        kind: "tableScan",
        file: "prepared/ed.obb",
        table: profile.roots.cookware,
      });
    const cookwareProof = proof("cookware", cookwareSources, recipe.cookware !== null);
    if (recipe.cookware === null && cookwareCode !== null) {
      cookwareProof.status = "unresolved";
      cookwareProof.reasonCode = "cookware_code_unresolved";
    }
    return [
      ...publishedFields.map((field) => proof(field, sources, recipe[field] !== null)),
      cookwareProof,
      {
        ...cookwareProof,
        field: "cookingRecipe.cookwareId",
        sources: [...cookwareSources, ...cookware.map((entry) => fieldSource(entry, [0]))],
      },
      proof(
        "slots",
        [
          asSource(
            tableSource(context.tables, row, [
              0,
              4,
              ...slotTagColumns.flatMap((field) => [field, field + 1]),
            ]),
          ),
        ],
        recipe.slots.length > 0,
      ),
      ...recipe.slots.map((slot, index) => {
        const base = slotTagColumns[slot.position - 1]!;
        const slotSources = [
          asSource(
            tableSource(context.tables, row, [0, 4, slot.kind === "item" ? base + 1 : base]),
          ),
        ];
        if (slot.kind === "item")
          slotSources.push(
            asSource(tableSource(context.tables, context.main.get(slot.itemId)!, [0])),
          );
        return proof(`slots.${index}`, slotSources, true);
      }),
      proof(
        "chanceSource",
        chanceEntry?.sources.map(asSource) ?? [
          { kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.cookingChanceSources },
        ],
        !!chanceEntry,
      ),
    ];
  });
}

import type { SourceProof } from "../../model.ts";
import type { CookingContext } from "./cooking.ts";
import { localizedSources, tableSource, type CollectionSource } from "./collection/evidence.ts";
import type { ObservedCookingRecipe } from "../../schemas/observed.ts";
import { slotTagColumns } from "./recipes.ts";
import type { readCookingChanceSources } from "./cooking-chance.ts";
import { profile } from "../../../profile.ts";

// 证据挂在菜肴的内嵌字段上，与发布契约中 cooking 的位置一致。
const publishedFields = ["difficulty", "unlockCondition", "cookware", "tastes"] as const;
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
    const row = context.recipesByProduct.get(recipe.productId)!;
    const difficulty = context.vocabulary.difficulties.get(context.tables.uint(row, 2));
    const sources = [
      tableSource(context.tables, row, [0, 2, 4, 15, 16]),
      ...(difficulty
        ? [
            tableSource(context.tables, difficulty, [0, 2]),
            ...localizedSources(context.tables, difficulty, [1]),
          ]
        : []),
      ...context.vocabulary.cookware
        .filter((entry) => context.tables.uint(entry, 2) === context.tables.uint(row, 16))
        .map((entry) => tableSource(context.tables, entry, [1, 2])),
    ].map(asSource);
    const proof = (
      field: string,
      sources: SourceProof["sources"],
      present: boolean,
    ): SourceProof => ({
      owner: "item",
      id: recipe.productId,
      field: `cooking.${field}`,
      sources,
      status: present ? "confirmed" : "absent",
      ruleId: "client.cooking.config",
      reasonCode: present ? null : "cooking_field_not_configured",
    });
    const chanceEntry = chance.byProduct.get(recipe.productId);
    return [
      ...publishedFields.map((field) => proof(field, sources, recipe[field] !== null)),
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

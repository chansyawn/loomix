import type { ContentContext } from "./context.ts";
import type { buildCookingAudit } from "./recipes.ts";
import type { readCookingChanceSources } from "./cooking-chance.ts";
import { parseUnlockCondition } from "./collection/conditions.ts";
import { TastesSchema } from "@loomix/schema/catalog";
import type { ObservedCookingRecipe } from "../../schemas/observed.ts";
import { profile } from "../../../profile.ts";

export type CookingContext = Pick<ContentContext, "tables" | "recipesByProduct" | "main"> & {
  vocabulary: Pick<ContentContext["vocabulary"], "difficulties" | "cookware">;
};

export function cookwareRows({ tables, vocabulary }: CookingContext, code: number | null) {
  return code === null ? [] : vocabulary.cookware.filter((entry) => tables.uint(entry, 2) === code);
}

export function readCookingRecipes(
  context: CookingContext,
  records: ReturnType<typeof buildCookingAudit>["records"],
  chance: ReturnType<typeof readCookingChanceSources>,
): ObservedCookingRecipe[] {
  const { tables, vocabulary } = context;
  const slotsByRecipe = new Map(
    records.map((record) => [
      record.recipeId,
      record.fields.ingredientSlots.flatMap((entry) => (entry.slot ? [entry.slot] : [])),
    ]),
  );
  return [...context.recipesByProduct.values()]
    .map((row) => {
      const difficulty = vocabulary.difficulties.get(tables.uint(row, 2));
      const rawCondition = tables.string(difficulty, 2);
      const cookware = cookwareRows(context, tables.uint(row, profile.fields.recipes.cookware));
      const rawTaste = tables.string(row, profile.fields.recipes.tastes);
      return {
        id: tables.id(row),
        productId: tables.uint(row, 4)!,
        difficultyId: tables.uint(row, 2),
        cookwareId: cookware.length === 1 ? tables.id(cookware[0]!) : null,
        difficulty: tables.text(difficulty, 1),
        unlockCondition: rawCondition ? parseUnlockCondition(rawCondition) : null,
        cookware: cookware.length === 1 ? tables.string(cookware[0], 1) : null,
        tastes: rawTaste
          ? TastesSchema.parse(
              [...new Set(rawTaste.split("|"))].map((value) =>
                value === "甜" ? "sweet" : value === "咸" ? "salty" : null,
              ),
            )
          : null,
        slots: slotsByRecipe.get(tables.id(row))!,
        chanceSource: chance.byProduct.get(tables.uint(row, 4)!)?.value ?? null,
      };
    })
    .sort((a, b) => a.id - b.id);
}

import { z } from "zod";
import { RaritySchema } from "../catalog/items.ts";
import { IdSchema } from "../common/identity.ts";

export const fertilizerEffects = ["yield", "vigor", "maturity"] as const;
export type FertilizerEffect = (typeof fertilizerEffects)[number];
// 客户端配肥档位从 1 开始，种植能力从 0 开始。
export const fertilizerDisplayLevel = (level: number) => level - 1;
const effectValues = z.strictObject({
  yield: z.number().nonnegative(),
  vigor: z.number().nonnegative(),
  maturity: z.number().nonnegative(),
});
const positive = z.number().int().positive();
const nonnegative = z.number().int().nonnegative();
const ingredient = z.strictObject({
  itemId: IdSchema,
  rarity: RaritySchema,
  score: z.number().nonnegative(),
  effects: effectValues,
});
const level = z.strictObject({
  level: positive.describe("One-based client tier used by unlockLevels."),
  displayLevel: nonnegative.describe(
    "Planting ability level shown to players, equal to level − 1.",
  ),
  output: z
    .strictObject({ scorebar: nonnegative, min: positive, max: positive })
    .array()
    .min(1)
    .describe(
      "Total output ranges in descending scorebar order. The table does not establish how the game handles equality at a threshold.",
    ),
  time: z
    .strictObject({ max: positive, minutes: positive })
    .array()
    .min(1)
    .describe("Duration by upper bound on total output, in ascending order."),
});
export const FertilizerBlendSchema = z
  .strictObject({
    maxIngredients: positive,
    effectLimits: z.strictObject({ yield: positive, vigor: positive, maturity: positive }),
    unlockLevels: z.strictObject({ yield: positive, vigor: positive, maturity: positive }),
    ingredients: ingredient.array(),
    products: z
      .strictObject({
        itemId: IdSchema,
        effect: z.enum(fertilizerEffects),
      })
      .array(),
    levels: level.array(),
  })
  .superRefine((data, ctx) => {
    const unique = (values: readonly number[], path: (number | string)[]) => {
      if (new Set(values).size !== values.length)
        ctx.addIssue({ code: "custom", path, message: "Duplicate fertilizer configuration" });
    };
    unique(
      data.ingredients.map(({ itemId }) => itemId),
      ["ingredients"],
    );
    unique(
      data.products.map(({ itemId }) => itemId),
      ["products"],
    );
    unique(
      data.levels.map(({ level }) => level),
      ["levels"],
    );
    data.levels.forEach(({ level, displayLevel, output, time }, index) => {
      if (displayLevel !== fertilizerDisplayLevel(level))
        ctx.addIssue({
          code: "custom",
          path: ["levels", index, "displayLevel"],
          message: "Fertilizer display level must match the client tier",
        });
      if (output.some(({ scorebar }, i) => i > 0 && scorebar >= output[i - 1]!.scorebar))
        ctx.addIssue({
          code: "custom",
          path: ["levels", index, "output"],
          message: "Fertilizer score thresholds must be strictly descending",
        });
      if (time.some(({ max }, i) => i > 0 && max <= time[i - 1]!.max))
        ctx.addIssue({
          code: "custom",
          path: ["levels", index, "time"],
          message: "Fertilizer time thresholds must be strictly ascending",
        });
      if (output.some(({ min, max }) => min > max))
        ctx.addIssue({
          code: "custom",
          path: ["levels", index, "output"],
          message: "Inverted fertilizer output range",
        });
    });
  });
export type FertilizerBlend = z.infer<typeof FertilizerBlendSchema>;
export const parseFertilizerBlend = (input: unknown) => FertilizerBlendSchema.parse(input);
export const emptyFertilizerBlend = (): FertilizerBlend => ({
  maxIngredients: 50,
  effectLimits: { yield: 100, vigor: 100, maturity: 100 },
  unlockLevels: { yield: 3, vigor: 4, maturity: 6 },
  ingredients: [],
  products: [],
  levels: [],
});
export function fertilizerBlendItemIds(data: FertilizerBlend) {
  return [...new Set([...data.ingredients, ...data.products].map(({ itemId }) => itemId))];
}

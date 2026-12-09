import { z } from "zod";
import { QualitySchema } from "../catalog/items.ts";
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
  rank: QualitySchema,
  score: z.number().nonnegative(),
  effects: effectValues,
});
const level = z.strictObject({
  level: positive,
  displayLevel: nonnegative,
  output: z.strictObject({ scorebar: nonnegative, min: positive, max: positive }).array().min(1),
  time: z.strictObject({ max: positive, minutes: positive }).array().min(1),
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
        description: z.string().min(1),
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
    data.levels.forEach(({ output, time }, index) => {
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
  })
  .transform((data) => ({
    ...data,
    // 早期格式 47 资源已写入显示等级，按原始档位恢复正确映射。
    levels: data.levels.map((tier) => ({
      ...tier,
      displayLevel: fertilizerDisplayLevel(tier.level),
    })),
  }));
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

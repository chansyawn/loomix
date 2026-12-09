import { z } from "zod";
import { QualitySchema } from "../catalog/items.ts";
import { IdSchema } from "../common/identity.ts";

export const fertilizerEffects = ["yield", "vigor", "maturity"] as const;
export type FertilizerEffect = (typeof fertilizerEffects)[number];
const effectValues = z.strictObject({
  yield: z.number().nonnegative(),
  vigor: z.number().nonnegative(),
  maturity: z.number().nonnegative(),
});
const positive = z.number().int().positive();
const nonnegative = z.number().int().nonnegative();
const ingredient = z.strictObject({
  itemId: IdSchema,
  variants: z
    .strictObject({
      rank: QualitySchema,
      score: z.number().nonnegative(),
      effects: effectValues,
    })
    .array()
    .min(1),
});
const level = z.strictObject({
  level: positive,
  displayLevel: positive,
  output: z.strictObject({ scorebar: nonnegative, min: positive, max: positive }).array(),
  time: z.strictObject({ max: positive, minutes: positive }).array(),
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
    data.ingredients.forEach(({ variants }, index) =>
      unique(
        variants.map(({ rank }) => rank),
        ["ingredients", index, "variants"],
      ),
    );
    data.levels.forEach(({ output, time }, index) => {
      unique(
        output.map(({ scorebar }) => scorebar),
        ["levels", index, "output"],
      );
      unique(
        time.map(({ max }) => max),
        ["levels", index, "time"],
      );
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

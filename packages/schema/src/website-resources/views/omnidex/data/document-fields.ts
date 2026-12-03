import { z } from "zod";
import { ItemAmountSchema, QualitySchema, ShopSchema } from "@loomix/schema/catalog";
import { IdSchema as id } from "@loomix/schema/common";
import { categoryNames } from "../category.ts";
import { INGREDIENT_TAG_GROUPS } from "../ingredients/tag-filter-policy.ts";

export const image = z.string().nullable();
export const textList = z.string().array().nullable();
export const entryName = z.object({ id, name: z.string().min(1) });
export const entryLink = entryName.extend({ image });
export const entrySummary = entryLink.extend({
  description: z.string().nullable(),
  quality: QualitySchema.nullable(),
});
export const category = z.enum(Object.keys(categoryNames) as (keyof typeof categoryNames)[]);
export const categorizedEntry = entrySummary.extend({ category: z.string().nullable() });
export const ingredientItem = entrySummary.extend({
  catalogCategory: category,
  browsable: z.boolean().optional(),
  cookingProductId: id.optional(),
  cardBackground: image.optional(),
});
export const ingredientTag = entryName.extend({
  internalName: z.string(),
  parentId: id.nullable(),
  group: z.enum(INGREDIENT_TAG_GROUPS.map(({ key }) => key)),
});
export const ingredientUsage = z.object({
  tags: ingredientTag.array(),
  dishes: z
    .object({
      dish: entrySummary,
      conditions: z.object({ position: id, label: z.string() }).array(),
    })
    .array(),
});
export const sourceTrees = ingredientItem.extend({ note: z.string().optional() }).array();
export const conceptImage = z.object({
  file: z.string(),
  tone: z.enum(["original", "monochrome"]),
});
export const inspoCardFace = z.object({
  background: z.object({ file: z.string(), width: id, height: id }).nullable(),
  foreground: image,
  quality: z.number().nullable(),
});
export const inspoCard = entryName.extend({
  inspoBoxName: z.string().nullable(),
  inspoBoxHint: z.string().nullable(),
  acquisitionHints: textList,
  face: inspoCardFace,
  materials: ItemAmountSchema.array().nullable(),
});
export const purchaseQuotes = ShopSchema.extend({
  prices: z
    .object({
      key: z.string(),
      amountLabel: z.string(),
      priceLabel: z.string(),
      currencyImage: image,
      note: z.string().nullable(),
    })
    .array(),
}).array();

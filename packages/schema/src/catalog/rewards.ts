import { z } from "zod";
import { ImageRefSchema } from "../assets/index.ts";
import { IdSchema, NullableTextSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const RewardSchema = ItemAmountSchema.extend({
  itemId: IdSchema.describe(
    "References a listed catalog.items[].id or a catalog.rewardDisplays[].id.",
  ),
});
export const RewardDisplaySchema = z.strictObject({
  id: IdSchema,
  kind: z.enum(["action", "titlePrefix", "titleSuffix", "title", "currency", "item"]),
  name: z.string().min(1),
  image: ImageRefSchema.nullable(),
  description: NullableTextSchema,
});
export const MilestoneSchema = z.strictObject({
  id: IdSchema,
  threshold: IdSchema,
  rewards: RewardSchema.array().min(1),
});
export const RewardCategorySchema = z.enum([
  "aquatic",
  "coastal",
  "terrestrial",
  "furniture",
  "clothing",
  "crop",
  "flower",
  "dish",
]);
export const CategoryRewardSchema = MilestoneSchema.extend({ category: RewardCategorySchema });
export type RewardDisplay = z.infer<typeof RewardDisplaySchema>;
export type RewardCategory = z.infer<typeof RewardCategorySchema>;
export type CategoryReward = z.infer<typeof CategoryRewardSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;

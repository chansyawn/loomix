import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const GatheringRewardSchema = ItemAmountSchema.extend({
  itemId: IdSchema.clone(),
  // 存在未确认的附加条件时，整组只发布数量。
  weight: IdSchema.nullable(),
});

const group = z.strictObject({
  id: z.string().min(1),
  rewards: GatheringRewardSchema.array().min(1),
});

export const GatheringSchema = z.discriminatedUnion("activity", [
  group.extend({ activity: z.literal("mining"), itemId: IdSchema }),
  group.extend({ activity: z.literal("felling"), itemId: IdSchema }),
  // 主星埋藏规则各自独立，不能把每条规则都归给同一个场景物品。
  group.extend({ activity: z.literal("digging"), ruleId: IdSchema }),
]);
export type Gathering = z.infer<typeof GatheringSchema>;
export type GatheringReward = z.infer<typeof GatheringRewardSchema>;

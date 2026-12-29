import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const GatheringRewardSchema = ItemAmountSchema.extend({
  itemId: IdSchema.clone(),
  // 有参考说明时使用基础权重，无法解释抽取规则时整组留空。
  weight: IdSchema.nullable(),
});

export const GatheringProbabilityReferenceSchema = z
  .enum(["mineralSpecialDrop", "inspoCardLimit"])
  .optional();
export const DiggingTriggerSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("lucaTreeLevel"), level: IdSchema }),
  z.strictObject({ kind: z.literal("meteorShowerPartyEnd"), storyLevel: IdSchema }),
]);
export type DiggingTrigger = z.infer<typeof DiggingTriggerSchema>;

const group = z.strictObject({
  id: z.string().min(1),
  probabilityReference: GatheringProbabilityReferenceSchema,
  rewards: GatheringRewardSchema.array().min(1),
});
const target = group.extend({ itemId: IdSchema, gatherCount: IdSchema });

export const GatheringSchema = z.discriminatedUnion("activity", [
  target.extend({ activity: z.literal("mining") }),
  target.extend({ activity: z.literal("felling") }),
  // 主星埋藏规则各自独立，不能把每条规则都归给同一个场景物品。
  group.extend({ activity: z.literal("digging"), ruleId: IdSchema, trigger: DiggingTriggerSchema }),
]);
export type Gathering = z.infer<typeof GatheringSchema>;
export type GatheringReward = z.infer<typeof GatheringRewardSchema>;

export function matchesGatheringActivity({
  activity,
  probabilityReference,
}: Pick<Gathering, "activity" | "probabilityReference">) {
  if (!probabilityReference) return true;
  return probabilityReference === "mineralSpecialDrop"
    ? activity === "mining"
    : activity === "felling";
}

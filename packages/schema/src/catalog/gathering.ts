import { z } from "zod";
import { confirmationSchema, IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const GatheringRewardSchema = ItemAmountSchema.extend({
  itemId: IdSchema.clone(),
  // 推算保留基础权重，无法解释的组整组留空。
  weight: IdSchema.nullable(),
});

export const GatheringProbabilityConfirmationSchema = confirmationSchema(
  z.enum(["mineralSpecialDrop", "inspoCardLimit"]),
  z.literal("unknownDropRules"),
);
export const DiggingTriggerSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("lucaTreeLevel"), level: IdSchema }),
  z.strictObject({ kind: z.literal("meteorShowerPartyEnd"), storyLevel: IdSchema }),
]);
export type DiggingTrigger = z.infer<typeof DiggingTriggerSchema>;

const group = z.strictObject({
  id: z.string().min(1),
  probabilityConfirmation: GatheringProbabilityConfirmationSchema,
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
  probabilityConfirmation,
}: Pick<Gathering, "activity" | "probabilityConfirmation">) {
  if (probabilityConfirmation.status !== "inferred") return true;
  return probabilityConfirmation.reason === "mineralSpecialDrop"
    ? activity === "mining"
    : activity === "felling";
}

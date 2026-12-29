import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const GatheringRewardSchema = ItemAmountSchema.extend({
  itemId: IdSchema.describe(
    "References catalog.items[].id. Different quantities of the same item are separate outcomes.",
  ),
  // 有参考说明时使用基础权重，无法解释抽取规则时整组留空。
  weight: IdSchema.nullable().describe(
    "Relative weight for one draw within this group, or null across the group when extra conditions are unresolved.",
  ),
});

export const GatheringProbabilityReferenceSchema = z
  .enum(["mineralSpecialDrop", "inspoCardLimit"])
  .optional()
  .describe(
    "When present, the chance per draw uses base weights. Special mineral drops or Inspo Card limits may change the actual outcome.",
  );
export const DiggingTriggerSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("lucaTreeLevel"), level: IdSchema }),
    z.strictObject({ kind: z.literal("meteorShowerPartyEnd"), storyLevel: IdSchema }),
  ])
  .describe(
    "Regular mounds unlock at the specified Luca Arbor level. storyLevel identifies the meteor shower storyline. Ending the party changes mound spawns for the rest of that day.",
  );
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

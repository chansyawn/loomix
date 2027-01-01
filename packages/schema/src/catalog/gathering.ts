import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const GatheringRewardSchema = ItemAmountSchema.extend({
  itemId: IdSchema.describe(
    "References catalog.items[].id. Different quantities of the same item are separate outcomes.",
  ),
  weight: IdSchema.nullable().describe(
    "Base weight for one draw. A limit or special drop on any candidate may affect the entire group. All weights are null when the group cannot be evaluated.",
  ),
  dailyDropLimit: z
    .strictObject({
      groupId: IdSchema.describe(
        "Identifies the same limit configuration across rewards and trees.",
      ),
      count: IdSchema.describe(
        "Inferred maximum number of Inspo Cards per day for this limit group.",
      ),
    })
    .optional()
    .describe(
      "Daily limit for Inspo Cards from chopping trees, inferred from game data and player reports. The daily period, which drops share a counter, when it resets and what happens at the limit are unconfirmed.",
    ),
  specialDrop: z
    .literal(true)
    .optional()
    .describe(
      "Marks a special drop in this mining pool only. Its effect on the draw is unknown. No cap or guaranteed drop can be inferred from this flag.",
    ),
});

export const DiggingTriggerSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("lucaTreeLevel"), level: IdSchema }),
    z.strictObject({ kind: z.literal("meteorShowerPartyEnd"), storyLevel: IdSchema }),
  ])
  .describe(
    "Regular mounds unlock at the specified Luca Arbor level. storyLevel identifies the meteor shower storyline. Ending the party changes mound spawns for the rest of that day.",
  );
export type DiggingTrigger = z.infer<typeof DiggingTriggerSchema>;

const group = z.strictObject({ id: z.string().min(1) });
const target = group.extend({ itemId: IdSchema, gatherCount: IdSchema });

export const GatheringSchema = z.discriminatedUnion("activity", [
  target.extend({
    activity: z.literal("mining"),
    rewards: GatheringRewardSchema.omit({ dailyDropLimit: true }).array().min(1),
  }),
  target.extend({
    activity: z.literal("felling"),
    rewards: GatheringRewardSchema.omit({ specialDrop: true }).array().min(1),
  }),
  // 主星埋藏规则各自独立，不能把每条规则都归给同一个场景物品。
  group.extend({
    activity: z.literal("digging"),
    ruleId: IdSchema,
    trigger: DiggingTriggerSchema,
    rewards: GatheringRewardSchema.omit({ dailyDropLimit: true, specialDrop: true }).array().min(1),
  }),
]);
export type Gathering = z.infer<typeof GatheringSchema>;
export type GatheringReward = z.infer<typeof GatheringRewardSchema>;

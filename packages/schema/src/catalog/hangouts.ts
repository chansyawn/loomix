import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const CatchActivitySchema = z.enum(["fish", "insect", "beach"]);
export const CatchOutcomeSchema = z.enum(["win", "draw", "lose"]);
export const HangoutRewardsSchema = ItemAmountSchema.extend({
  itemId: IdSchema.clone(),
  weight: IdSchema.clone(),
})
  .array()
  .min(1);
export const HangoutGameSchema = z.discriminatedUnion("activity", [
  z.strictObject({
    id: IdSchema,
    activity: CatchActivitySchema,
    win: HangoutRewardsSchema,
    draw: HangoutRewardsSchema,
    lose: HangoutRewardsSchema,
  }),
  z.strictObject({
    id: IdSchema,
    activity: z.literal("treasure"),
    reward: ItemAmountSchema.extend({ itemId: IdSchema.clone() }),
  }),
]);
export type HangoutGame = z.infer<typeof HangoutGameSchema>;
export type CatchActivity = z.infer<typeof CatchActivitySchema>;
export type CatchOutcome = z.infer<typeof CatchOutcomeSchema>;

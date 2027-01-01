import { z } from "zod";
import { IdSchema } from "../common/identity.ts";
import { ItemAmountSchema } from "./recipes.ts";

export const CatchActivitySchema = z.enum(["fish", "insect", "beach"]);
export const CatchOutcomeSchema = z.enum(["win", "draw", "lose"]);
export const HangoutRewardsSchema = ItemAmountSchema.extend({
  itemId: IdSchema.describe(
    "One possible reward for this match outcome. References catalog.items[].id.",
  ),
  weight: IdSchema.describe("Relative selection weight within this game's win, draw or lose list."),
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
    reward: ItemAmountSchema.extend({
      itemId: IdSchema.describe(
        "Gift box received directly for participating in treasure hunting. References catalog.items[].id.",
      ),
    }),
  }),
]);
export type HangoutGame = z.infer<typeof HangoutGameSchema>;
export type CatchActivity = z.infer<typeof CatchActivitySchema>;
export type CatchOutcome = z.infer<typeof CatchOutcomeSchema>;

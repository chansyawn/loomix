import { CatchActivitySchema, type CatchActivity, type CatchOutcome } from "@loomix/schema/catalog";
import type { HangoutSource } from "@loomix/schema/website-resources";
import { activityLocation } from "../../location";

export const treasureAnchor = "treasure";

export function matchAnchor(activities: readonly CatchActivity[]) {
  return `hangout-${activities.join("-")}`;
}

export function outcomeAnchor(activities: readonly CatchActivity[], outcome: CatchOutcome) {
  // 比赛的奖励配置分开时，给赛果和物品都保留比赛范围。
  return activities.length === CatchActivitySchema.options.length
    ? outcome
    : `${matchAnchor(activities)}-${outcome}`;
}

export function matchRewardAnchor(heading: string, itemId: number) {
  return `${heading}-${itemId}`;
}

export function hangoutRewardLocation(source: HangoutSource, itemId: number) {
  const hash =
    source.outcome === "participate"
      ? treasureAnchor
      : matchRewardAnchor(outcomeAnchor(source.activities, source.outcome), itemId);
  return { ...activityLocation("hangouts"), hash };
}

import type { GatheringGroup, GuideView, HangoutRewards } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import { activityNames, outcomeLabels } from "./hangouts/labels";
import { gatheringTitle } from "./gathering/labels";
import { activityGuidePages, activityIds, type Activity } from "../location";

export type ActivitiesData = { gathering: GatheringGroup[]; hangouts: HangoutRewards };

export const activityLabels = {
  mining: m.handbook_mining,
  felling: m.handbook_felling,
  digging: m.handbook_digging,
  hangouts: m.handbook_hangouts,
};

export function activityTool(activity: Activity) {
  if (activity === "hangouts") return null;
  return activity === "digging" ? m.handbook_shovel() : m.handbook_mattock();
}

export function relatedGuides(activity: Activity, guide: GuideView) {
  return activityGuidePages[activity].flatMap((id) => guide.pages.filter((page) => page.id === id));
}

export function relatedActivities(page: number) {
  return activityIds.filter((activity) => activityGuidePages[activity].includes(page));
}

export type ActivitySelection = {
  activity: Activity;
  source?: number;
  item?: number;
};

export type ActivityResult = ActivitySelection & { name: string };

export function findActivities({ gathering, hangouts }: ActivitiesData, query: string) {
  const matches = createNameMatcher(query);
  const results: ActivityResult[] = [];
  for (const activity of activityIds) {
    const name = activityLabels[activity]();
    const tool = activityTool(activity);
    if (
      matches(name) ||
      (tool && matches(tool)) ||
      (activity === "digging" && matches(m.handbook_mound()))
    ) {
      results.push({ activity, name });
      continue;
    }
    const seen = new Set<number>();
    function matchItem(reward: { id: number; name: string; aliases?: string[] }) {
      if (!seen.has(reward.id) && matches(reward)) {
        seen.add(reward.id);
        results.push({ activity, name: reward.name, item: reward.id });
      }
    }
    if (activity === "hangouts") {
      const labels = [
        m.hangout_treasure(),
        ...Object.values(outcomeLabels).map((label) => label()),
        ...hangouts.matches.map((match) => activityNames(match.activities)),
      ];
      if (labels.some(matches)) results.push({ activity, name });
      for (const match of hangouts.matches)
        for (const reward of [...match.win, ...match.draw, ...match.lose]) matchItem(reward);
      if (hangouts.treasure) matchItem(hangouts.treasure);
    } else {
      for (const group of gathering) {
        if (group.activity !== activity) continue;
        const title = gatheringTitle(group);
        const party = group.activity === "digging" && group.trigger.kind === "meteorShowerPartyEnd";
        if (matches(title) || (party && matches(m.handbook_meteor_party_quest())))
          results.push({ activity, name: title, source: group.id });
        for (const reward of group.rewards) matchItem(reward);
      }
    }
  }
  return results;
}

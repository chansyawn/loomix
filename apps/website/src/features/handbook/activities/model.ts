import type { GatheringGroup, HangoutRewards } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import { matchHeadings, treasureHeading } from "./hangouts/labels";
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

export function activitySearchTerms(activity: Activity) {
  return {
    name: activityLabels[activity](),
    aliases: activity === "digging" ? [m.handbook_mound()] : [],
    tool: activityTool(activity),
  };
}

export function relatedActivities(page: number) {
  return activityIds.filter((activity) =>
    activityGuidePages[activity].some(({ id }) => id === page),
  );
}

export type ActivitySelection = {
  activity: Activity;
  source?: number;
  item?: number;
  anchor?: string;
};

export type ActivityResult = ActivitySelection & { name: string; caption?: string };

export function findActivities({ gathering, hangouts }: ActivitiesData, query: string) {
  const matches = createNameMatcher(query);
  const results: ActivityResult[] = [];
  for (const activity of activityIds) {
    const terms = activitySearchTerms(activity);
    const { name, tool } = terms;
    if (matches(terms)) {
      results.push({ activity, name });
      continue;
    }
    if (tool && matches(tool)) {
      results.push({ activity, name, caption: tool });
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
      const headings = hangouts.matches.flatMap(({ activities }) =>
        Object.values(matchHeadings(activities)),
      );
      if (hangouts.treasure) headings.push(treasureHeading());
      const hit = headings.find(({ label }) => matches(label));
      if (hit) results.push({ activity, name, caption: hit.label, anchor: hit.anchor });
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

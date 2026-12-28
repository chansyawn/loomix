import type { ActivitiesView } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { createNameMatcher } from "@/features/name-search/matcher";
import { matchHeadings, treasureHeading } from "./hangouts/labels";
import { matchRewardAnchor, treasureAnchor } from "./hangouts/location";
import { gatheringTitle } from "./gathering/labels";
import { dropAnchor, gatheringAnchor } from "./gathering/location";
import { activityGuidePages, activityIds, type Activity } from "../location";

export function abilityAnchor(id: number) {
  return `neighbor-${id}`;
}

export const activityLabels = {
  mining: m.handbook_mining,
  felling: m.handbook_felling,
  digging: m.handbook_digging,
  hangouts: m.handbook_hangouts,
  abilities: m.handbook_abilities,
};

export function activityTool(activity: Activity) {
  if (activity === "hangouts" || activity === "abilities") return null;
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
  drop?: number;
  anchor?: string;
};

export type ActivityResult = ActivitySelection & { name: string; caption?: string };

export function findActivities({ gathering, hangouts, abilities }: ActivitiesView, query: string) {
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
    function matchItem(reward: { id: number; name: string; aliases?: string[] }, anchor: string) {
      if (!seen.has(reward.id) && matches(reward)) {
        seen.add(reward.id);
        results.push({
          activity,
          name: reward.name,
          caption: activity === "felling" ? m.tree_drops() : name,
          ...(activity === "mining" || activity === "felling" ? { drop: reward.id } : { anchor }),
        });
      }
    }
    if (activity === "abilities") {
      for (const neighbor of abilities) {
        const ability = neighbor.abilities.find(({ name }) => name && matches(name));
        if (matches(neighbor) || ability)
          results.push({
            activity,
            name: neighbor.name,
            caption: ability?.name ?? name,
            anchor: abilityAnchor(neighbor.id),
          });
      }
    } else if (activity === "hangouts") {
      const games = hangouts.matches.map((match) => ({
        match,
        titles: matchHeadings(match.activities),
      }));
      const headings = games.flatMap(({ titles }) => Object.values(titles));
      if (hangouts.treasure) headings.push(treasureHeading());
      const hit = headings.find(({ label }) => matches(label));
      if (hit) results.push({ activity, name, caption: hit.label, anchor: hit.anchor });
      for (const { match, titles } of games) {
        for (const outcome of ["win", "draw", "lose"] as const)
          for (const reward of match[outcome])
            matchItem(reward, matchRewardAnchor(titles[outcome].anchor, reward.id));
      }
      if (hangouts.treasure && hit?.anchor !== treasureAnchor)
        matchItem(hangouts.treasure, treasureAnchor);
    } else {
      for (const group of gathering) {
        if (group.activity !== activity) continue;
        const title = gatheringTitle(group);
        const party = group.activity === "digging" && group.trigger.kind === "meteorShowerPartyEnd";
        if (matches(title) || (party && matches(m.handbook_meteor_party_quest()))) {
          results.push({
            activity,
            name: title,
            caption: group.activity === "felling" ? m.source_tree() : name,
            anchor: gatheringAnchor(group),
          });
        }
        for (const reward of group.rewards) matchItem(reward, dropAnchor(reward.id));
      }
    }
  }
  return results;
}

import type { CatchActivity, CatchOutcome } from "@loomix/schema/catalog";
import type { HangoutRewards } from "@loomix/schema/website-resources";
import { formatProbability } from "@/features/localization/probability";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { matchAnchor, outcomeAnchor, treasureAnchor } from "./location";

const activityLabels = {
  fish: m.hangout_fish,
  insect: m.hangout_insect,
  beach: m.hangout_beach,
};

export const outcomeLabels = {
  win: m.hangout_win,
  draw: m.hangout_draw,
  lose: m.hangout_lose,
};

export function activityNames(activities: readonly CatchActivity[]) {
  return activities.map((activity) => activityLabels[activity]()).join(m.list_separator());
}

export function matchHeadings(activities: readonly CatchActivity[]) {
  const outcome = (key: CatchOutcome) => ({
    anchor: outcomeAnchor(activities, key),
    label: outcomeLabels[key](),
  });
  return {
    games: { anchor: matchAnchor(activities), label: activityNames(activities) },
    win: outcome("win"),
    draw: outcome("draw"),
    lose: outcome("lose"),
  };
}

export function treasureHeading() {
  return { anchor: treasureAnchor, label: m.hangout_treasure() };
}

export function materialChance({ uniformMaterialChance, lose }: HangoutRewards["matches"][number]) {
  if (uniformMaterialChance === null) return null;
  return m.hangout_equal_materials({
    count: lose.length.toLocaleString(getLocale()),
    chance: formatProbability(uniformMaterialChance),
  });
}

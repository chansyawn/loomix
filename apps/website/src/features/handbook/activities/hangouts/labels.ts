import type { CatchActivity } from "@loomix/schema/catalog";
import { m } from "@/paraglide/messages.js";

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

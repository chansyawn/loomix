import type { GatheringGroup } from "@loomix/schema/website-resources";
import type { ActivitySelection } from "../model";

export function selectGathering(
  groups: GatheringGroup[],
  { activity, source, item }: ActivitySelection,
) {
  const candidates = groups.filter((group) => group.activity === activity);
  const matches = candidates.filter((group) => group.rewards.some((reward) => reward.id === item));
  const options = matches.length ? matches : candidates;
  const selected = options.find((group) => group.id === source) ?? options[0];
  const reward = selected?.rewards.find((reward) => reward.id === item);
  return { options, selected, reward };
}

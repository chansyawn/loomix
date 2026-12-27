import type { GatheringGroup } from "@loomix/schema/website-resources";
import { z } from "zod";
import { filterId } from "@/features/wiki-pages/list-page/search";
import type { ActivitySelection } from "../model";
import { dropAnchor } from "./location";

export const fellingSearchSchema = z.object({ tree: filterId });

export function selectGathering(
  groups: GatheringGroup[],
  { activity, tree, anchor }: ActivitySelection,
) {
  const options = groups.filter((group) => group.activity === activity);
  // 从产物反查时默认打开首个匹配的树种，保留其他树种供切换。
  let selected = options.find((group) => group.id === tree);
  if (!selected && activity === "felling" && anchor) {
    selected = options.find((group) =>
      group.rewards.some((reward) => dropAnchor(reward.id) === anchor),
    );
  }
  return { options, selected: selected ?? options[0] };
}

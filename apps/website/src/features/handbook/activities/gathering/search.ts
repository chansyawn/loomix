import type { GatheringGroup } from "@loomix/schema/website-resources";
import { z } from "zod";
import { filterId } from "@/features/wiki-pages/list-page/search";
import type { ActivitySelection } from "../model";
import { dropAnchor } from "./location";

export const fellingSearchSchema = z.object({ tree: filterId });

export type GatheringPreviewTarget =
  | { tree: number; item?: never }
  | { item: number; tree?: never };

export function previewGroups(groups: GatheringGroup[], target: GatheringPreviewTarget) {
  if (target.tree !== undefined)
    return groups.filter((group) => group.activity === "felling" && group.id === target.tree);
  return groups.filter((group) => group.rewards.some((reward) => reward.id === target.item));
}

// 预览只缩短列表，概率仍按整组计算。同一产物的不同数量一起保留。
export function previewRewards(group: GatheringGroup, item?: number) {
  const current = group.rewards.filter((reward) => reward.id === item);
  const others = group.rewards.filter((reward) => reward.id !== item);
  const remaining = [
    ...others.filter((reward) => !reward.card),
    ...others.filter((reward) => reward.card),
  ];
  return [...current, ...remaining.slice(0, Math.max(0, 4 - current.length))];
}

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

import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import { activityLocation } from "../../location";

export function gatheringAnchor(group: GatheringGroup | GatheringSource) {
  if (group.activity === "digging")
    return group.trigger.kind === "meteorShowerPartyEnd" ? "meteor" : "regular";
  return group.activity === "mining" ? `mine-${group.id}` : `tree-${group.id}`;
}

export function dropAnchor(itemId: number) {
  return `drop-${itemId}`;
}

export function treeLocation(id: number) {
  return { ...activityLocation("felling"), hash: `tree-${id}` };
}

export function groupLocation(group: GatheringGroup | GatheringSource) {
  return { ...activityLocation(group.activity), hash: gatheringAnchor(group) };
}

export function dropLocation(activity: "felling" | "mining", drop: number) {
  return { to: "/handbook", search: { activity, drop } } as const;
}

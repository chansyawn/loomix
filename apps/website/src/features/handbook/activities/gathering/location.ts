import type { GatheringGroup } from "@loomix/schema/website-resources";
import { activityLocation } from "../../location";

export function mineAnchor(id: number) {
  return `mine-${id}`;
}

export function gatheringAnchor(group: GatheringGroup) {
  if (group.activity === "mining") return mineAnchor(group.id);
  if (group.activity === "digging")
    return group.trigger.kind === "meteorShowerPartyEnd" ? "meteor" : "regular";
}

export function dropAnchor(itemId: number) {
  return `drop-${itemId}`;
}

export function treeLocation(tree: number) {
  return { to: "/handbook", search: { activity: "felling", tree } } as const;
}

export function mineLocation(id: number) {
  return { ...activityLocation("mining"), hash: mineAnchor(id) };
}

export function groupLocation(group: GatheringGroup) {
  if (group.activity === "felling") return treeLocation(group.id);
  if (group.activity === "mining") return mineLocation(group.id);
  return { ...activityLocation(group.activity), hash: gatheringAnchor(group) };
}

export function dropLocation(activity: "felling" | "digging", itemId: number) {
  return { ...activityLocation(activity), hash: dropAnchor(itemId) };
}

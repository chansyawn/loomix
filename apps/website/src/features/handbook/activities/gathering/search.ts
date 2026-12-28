import type { GatheringGroup } from "@loomix/schema/website-resources";
import { z } from "zod";
import { filterId } from "@/features/wiki-pages/list-page/search";
import type { ActivitySelection } from "../model";

export const gatheringSearchSchema = z.object({ drop: filterId });

export type GatheringReward = GatheringGroup["rewards"][number];

export function findAppleTree(groups: GatheringGroup[]) {
  for (const group of groups) {
    if (group.activity === "felling" && group.id === 50193) return group;
  }
}

export function gatheringRewards(group: GatheringGroup, selectedId?: number) {
  const rewards = [...group.rewards].sort(
    (a, b) =>
      Number(b.id === selectedId) - Number(a.id === selectedId) ||
      (b.probability ?? 0) - (a.probability ?? 0),
  );
  return {
    cards: rewards.filter((reward) => reward.card),
    materials: rewards.filter((reward) => !reward.card),
  };
}

export function groupGathering<Row, Key>(rows: Row[], keyOf: (row: Row) => Key) {
  const grouped = new Map<Key, Row[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const entries = grouped.get(key);
    if (entries) entries.push(row);
    else grouped.set(key, [row]);
  }
  return grouped;
}

export function selectGathering(groups: GatheringGroup[], { activity, drop }: ActivitySelection) {
  const options = groups.filter((group) => group.activity === activity);
  const drops = new Map<number, { item: GatheringReward; count: number }>();
  for (const group of options) {
    const seen = new Set<number>();
    for (const item of group.rewards) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      const existing = drops.get(item.id);
      if (existing) existing.count++;
      else drops.set(item.id, { item, count: 1 });
    }
  }
  const ordered = [...drops.values()].sort(
    (a, b) =>
      Number(!!a.item.card) - Number(!!b.item.card) ||
      b.count - a.count ||
      (b.item.probability ?? 0) - (a.item.probability ?? 0),
  );
  // 始终按全章选出最常见的两种材料，切换筛选时保持列和整组概率稳定。
  const common = ordered
    .filter(({ item, count }) => !item.card && count > 1)
    .slice(0, 2)
    .map(({ item }) => item)
    .sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0));
  const selected = drop ? drops.get(drop)?.item : undefined;
  const visible = selected
    ? options.filter((group) => group.rewards.some((reward) => reward.id === selected.id))
    : options;
  return { options, visible, selected, common, drops: ordered.map(({ item }) => item) };
}

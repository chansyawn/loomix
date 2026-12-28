import type { RewardAmount } from "@/features/entry-relations/reward-data";
import type { RewardRelations } from "@/features/entry-relations/reward-index";
import { remainingSourceHints } from "@/features/handbook/activities/gathering/labels";
import { m } from "@/paraglide/messages.js";
import type { OmnidexDetailDocument } from "./document";

type Exchange = NonNullable<RewardRelations["keepsakes"]>[number];

export function groupKeepsakeSources(entries: readonly Exchange[]) {
  const groups = new Map<string, Exchange[]>();
  for (const entry of entries) {
    const { rank, requiresPass, cost, repeatCost, reward } = entry.row;
    const key = [
      rank,
      requiresPass,
      cost.item.id,
      cost.quantity,
      repeatCost?.item.id,
      repeatCost?.quantity,
      reward.item.id,
      reward.quantity,
    ].join("-");
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  return Array.from(groups, ([key, sources]) => ({ key, sources, row: sources[0]!.row })).sort(
    ({ row: a }, { row: b }) =>
      Number(!!a.cost.item.themeSeasons?.length) - Number(!!b.cost.item.themeSeasons?.length) ||
      a.cost.item.id - b.cost.item.id ||
      a.rank - b.rank ||
      Number(a.requiresPass) - Number(b.requiresPass) ||
      a.cost.quantity - b.cost.quantity,
  );
}

export type KeepsakeSourceGroup = ReturnType<typeof groupKeepsakeSources>[number];

export function acquisitionHints(
  {
    entry,
    model,
    rewards,
    itemRelations,
  }: Pick<OmnidexDetailDocument, "entry" | "model" | "rewards" | "itemRelations">,
  collectionCount: number,
) {
  const hints = remainingSourceHints(entry.acquisitionHints, itemRelations?.gatheringSources);
  if (itemRelations?.giftBox && entry.description) {
    const description = entry.description.replace(/\p{P}+$/u, "");
    for (const hint of hints) if (hint.replace(/\p{P}+$/u, "") === description) hints.delete(hint);
  }
  // 只替换客户端同一条获取提示，保留花箱的制作方式等并行来源。
  if (collectionCount === 1) hints.delete(m.omnidex_reward());
  if (collectionCount > 1) hints.add(m.omnidex_reward());
  if (rewards?.keepsakes?.length) hints.delete(m.neighbor_keepsake_source());
  if (rewards?.wonder?.length) hints.delete(m.wonder_keepsake_source());

  if (model.category === "construction" && model.detail.view === "lucaFruits") {
    const { source, sourceHint } = model.detail.record;
    if (source === "galaxy") return [sourceHint, ...hints];
    const detailed =
      (source === "neighbor" && rewards?.keepsakes?.length) ||
      (source === "wonder" && rewards?.wonder?.length);
    if (!detailed) return [sourceHint];
  }
  return entry.initiallyAvailable ? [m.initially_available(), ...hints] : [...hints];
}

function rewardRange(quantities: number[]) {
  if (!quantities.length) return;
  return { count: quantities.length, min: Math.min(...quantities), max: Math.max(...quantities) };
}

export function collectionSources(
  { collections = [], categories = [], milestones = [] }: RewardRelations,
  itemId: number,
) {
  function amounts({ rewards }: { rewards: RewardAmount[] }) {
    return rewards.filter(({ item }) => item.id === itemId).map(({ quantity }) => quantity);
  }
  const completions = rewardRange(collections.map(({ quantity }) => quantity));
  const quantities = rewardRange([
    ...categories.flatMap(amounts),
    ...milestones.flatMap(({ tier }) => amounts(tier)),
  ]);
  return {
    completions,
    quantities,
    total: (completions?.count ?? 0) + (quantities?.count ?? 0),
  };
}

export type CollectionSources = ReturnType<typeof collectionSources>;

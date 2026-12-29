import { acquisitionHintIds } from "@loomix/schema/catalog";
import { neighborRewardLevels } from "@loomix/schema/neighbors";
import { hintLabels, type DisplayHint } from "../acquisition-hints";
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
  const { collectionReward, neighborKeepsake, wonderKeepsake, lucaTree } = acquisitionHintIds;
  const covered = new Set<number>();
  if (collectionCount === 1) covered.add(collectionReward);
  if (rewards?.keepsakes?.length) covered.add(neighborKeepsake);
  if (rewards?.wonder?.length) covered.add(wonderKeepsake);

  const labels: DisplayHint[] = [];
  if (model.category === "construction" && model.detail.view === "lucaFruits") {
    const { source, sourceHint } = model.detail.record;
    const related = {
      neighbor: neighborKeepsake,
      wonder: wonderKeepsake,
      tree: lucaTree,
      galaxy: undefined,
    }[source];
    if (!related || !covered.has(related)) labels.push({ label: sourceHint });
    if (related) covered.add(related);
  }
  if (entry.initiallyAvailable) labels.push({ label: m.initially_available() });
  const hints = remainingSourceHints(entry.acquisitionHints, itemRelations?.gatheringSources);
  for (const hint of hints) if (!covered.has(hint.sourceId)) labels.push(hint);
  if (collectionCount > 1 && !hints.some(({ sourceId }) => sourceId === collectionReward))
    labels.push({ label: m.omnidex_reward() });

  if (itemRelations?.giftBox && entry.description) {
    const description = entry.description.replace(/\p{P}+$/u, "");
    return labels.filter(({ label }) => label?.replace(/\p{P}+$/u, "") !== description);
  }
  return labels;
}

export function exclusiveHintLabels(
  hints: readonly DisplayHint[],
  kind: NonNullable<RewardRelations["exclusive"]>[number]["kind"],
  neighborName: string,
) {
  return hintLabels(
    hints.map((hint) => {
      const { sourceId, label } = hint;
      if (sourceId === acquisitionHintIds.neighborEvent && label)
        return { label: `${neighborName} · ${label}` };
      if (kind === "clothing" && sourceId === acquisitionHintIds.bondTasks)
        return {
          label: `${neighborName} · ${m.bond_task_level({ level: neighborRewardLevels.clothing })}`,
        };
      return hint;
    }),
  );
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

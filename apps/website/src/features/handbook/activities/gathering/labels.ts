import { acquisitionHintIds, type AcquisitionHint } from "@loomix/schema/catalog";
import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

const sourceIds = {
  felling: [acquisitionHintIds.felling],
  mining: [acquisitionHintIds.mining],
  digging: [acquisitionHintIds.shovel, acquisitionHintIds.mound],
};

// 只去掉有明细对应的通用提示，保留客户端给出的地点、条件和其他获取方式。
export function remainingSourceHints(
  hints?: readonly AcquisitionHint[] | null,
  sources?: GatheringSource[],
) {
  const covered = new Set<number>(sources?.flatMap(({ activity }) => sourceIds[activity]));
  return hints?.filter(({ sourceId }) => !covered.has(sourceId)) ?? [];
}

export function gatheringTitle(group: GatheringGroup | GatheringSource) {
  if (group.activity !== "digging") return group.name;
  return group.trigger.kind === "lucaTreeLevel"
    ? m.handbook_regular_mound()
    : m.handbook_party_mound();
}

export function gatheringCondition(group: GatheringGroup | GatheringSource) {
  if (group.activity !== "digging") {
    const count = group.gatherCount.toLocaleString(getLocale());
    return group.activity === "mining"
      ? m.handbook_mining_count({ count })
      : m.handbook_felling_count({ count });
  }
  const { trigger } = group;
  if (trigger.kind === "lucaTreeLevel")
    return m.handbook_regular_mound_condition({ level: trigger.level.toLocaleString(getLocale()) });
  return m.handbook_party_mound_condition({
    level: trigger.storyLevel.toLocaleString(getLocale()),
    quest: m.handbook_meteor_party_quest(),
  });
}

const probabilityReasons = {
  mineralSpecialDrop: m.handbook_mineral_chance_hint,
  inspoCardLimit: m.handbook_card_chance_hint,
};

export function gatheringReference(groups: (GatheringGroup | GatheringSource)[]) {
  const marked = groups.filter((group) => group.probabilityReference);
  const reason = marked[0]?.probabilityReference;
  if (!reason) return;
  const description = probabilityReasons[reason]();
  if (marked.length === groups.length) return { description, scope: "" };

  // 只有创想卡掉落范围和参考标记完全吻合时，才用一条组名概括所有树种。
  const coversCardTrees =
    reason === "inspoCardLimit" &&
    groups.every(
      (group) =>
        "rewards" in group &&
        group.rewards.some(({ card }) => card?.kind === "inspoCard") ===
          !!group.probabilityReference,
    );
  const scope = coversCardTrees
    ? m.handbook_card_trees()
    : marked.map(gatheringTitle).join(m.list_separator());
  return { description, scope };
}

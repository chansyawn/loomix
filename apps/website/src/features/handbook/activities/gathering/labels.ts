import { acquisitionHintIds, type AcquisitionHint } from "@loomix/schema/catalog";
import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import { referenceNotes } from "@/features/wiki-pages/reference-notes";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { groupGathering } from "./search";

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

export function gatheringReferenceKey(group: GatheringGroup | GatheringSource) {
  if (group.activity === "mining" && group.hasSpecialDrops) return "mining";
  if (group.activity === "felling") return group.dailyCardLimit;
}

export function gatheringReferences(groups: (GatheringGroup | GatheringSource)[]) {
  const references = [];
  for (const [key, marked] of groupGathering(groups, gatheringReferenceKey)) {
    if (key === undefined) continue;
    const note = key === "mining" ? referenceNotes.mining() : referenceNotes.felling(key);
    let scope = "";
    if (marked.length !== groups.length) {
      // 卡片身份只用于概括已确认的适用范围，不能据此推断限额。
      const coversCardTrees =
        key !== "mining" &&
        groups.every(
          (group) =>
            "rewards" in group &&
            group.rewards.some(({ card }) => card?.kind === "inspoCard") ===
              (gatheringReferenceKey(group) === key),
        );
      scope = coversCardTrees
        ? m.handbook_card_trees()
        : marked.map(gatheringTitle).join(m.list_separator());
    }
    references.push({ key, note, scope });
  }
  return references;
}

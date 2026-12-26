import type { GatheringGroup } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

export function gatheringTitle(group: GatheringGroup) {
  if (group.activity !== "digging") return group.name;
  return group.trigger.kind === "lucaTreeLevel"
    ? m.handbook_regular_mound()
    : m.handbook_party_mound();
}

export function gatheringCondition(group: GatheringGroup) {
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

export const probabilityReasons = {
  mineralSpecialDrop: m.handbook_mineral_chance_hint,
  inspoCardLimit: m.handbook_card_chance_hint,
  unknownDropRules: m.handbook_unknown_chance_hint,
};

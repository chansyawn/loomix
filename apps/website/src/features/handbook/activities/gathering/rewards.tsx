import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { m } from "@/paraglide/messages.js";
import { HintTooltip } from "@/ui/components/tooltip";
import { RewardItems } from "../reward-items";
import { dropAnchor } from "./location";
import { gatheringTitle, probabilityReasons } from "./labels";
import { gatheringRewards } from "./search";

export function GatheringRewards({
  group,
  explainChance,
}: {
  group: GatheringGroup;
  explainChance: boolean;
}) {
  const { cards, materials } = gatheringRewards(group);

  function items(rewards: GatheringGroup["rewards"]) {
    return <RewardItems items={rewards} anchorFor={dropAnchor} />;
  }

  return (
    <div className="grid min-w-0 gap-2">
      <DropChance groups={[group]} explain={explainChance} />
      {cards.length && materials.length ? (
        <>
          <div className="min-w-0">
            <h4 className="type-caption text-muted-foreground">{m.materials()}</h4>
            {items(materials)}
          </div>
          <div className="min-w-0">
            <h4 className="type-caption text-muted-foreground">{m.inspo_card()}</h4>
            {items(cards)}
          </div>
        </>
      ) : (
        items(cards.length ? cards : materials)
      )}
    </div>
  );
}

export function DropChance({
  groups,
  explain,
  subject,
}: {
  groups: (GatheringGroup | GatheringSource)[];
  explain: boolean;
  subject?: string;
}) {
  if (!groups.some((group) => ("rewards" in group ? group.rewards[0] : group).probability !== null))
    return null;
  const chance = m.handbook_single_drop_chance();
  // 同一玩法的参考依据相同。只有部分行需要说明时，标清它们的名称。
  const marked = groups.filter((group) => group.probabilityReference);
  const reference = marked[0]?.probabilityReference;
  const scope =
    marked.length < groups.length ? marked.map(gatheringTitle).join(m.list_separator()) : "";
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground">
      {explain ? <HintTooltip label={chance} content={m.handbook_single_drop_hint()} /> : chance}
      {reference && (
        <span className="inline-flex flex-wrap items-center gap-x-1.5">
          {scope}
          <ReferenceBadge
            subject={`${scope || subject || gatheringTitle(groups[0]!)} · ${chance}`}
            description={probabilityReasons[reference]()}
          />
        </span>
      )}
    </div>
  );
}

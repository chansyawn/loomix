import type { GatheringGroup } from "@loomix/schema/website-resources";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { m } from "@/paraglide/messages.js";
import { HintTooltip } from "@/ui/components/tooltip";
import { RewardItems } from "../reward-items";
import { dropAnchor } from "./location";
import { gatheringTitle, probabilityReasons } from "./labels";

export function GatheringRewards({
  group,
  explainChance,
  preview,
}: {
  group: GatheringGroup;
  explainChance: boolean;
  preview?: { rewards: GatheringGroup["rewards"]; item?: number };
}) {
  const chance = m.handbook_single_drop_chance();
  const reference = group.probabilityReference;
  const visible = preview?.rewards ?? group.rewards;
  const cards = visible.filter((reward) => reward.card);
  const materials = visible.filter((reward) => !reward.card);

  function items(rewards: GatheringGroup["rewards"]) {
    return (
      <RewardItems
        items={rewards}
        anchorFor={preview ? undefined : dropAnchor}
        currentItem={preview?.item}
      />
    );
  }

  return (
    <div className="grid min-w-0 gap-2">
      {group.rewards[0].probability !== null && (
        <div className="flex flex-wrap items-center gap-x-2 type-caption text-muted-foreground">
          {explainChance ? (
            <HintTooltip label={chance} content={m.handbook_single_drop_hint()} />
          ) : (
            chance
          )}
          {reference && (
            <ReferenceBadge
              subject={`${gatheringTitle(group)} · ${chance}`}
              description={probabilityReasons[reference]()}
            />
          )}
        </div>
      )}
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
        items(visible)
      )}
    </div>
  );
}

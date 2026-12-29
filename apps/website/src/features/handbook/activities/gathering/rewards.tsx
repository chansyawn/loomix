import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { m } from "@/paraglide/messages.js";
import { RewardItems } from "../reward-items";
import { dropAnchor } from "./location";
import { gatheringCondition, gatheringReference, gatheringTitle } from "./labels";
import { gatheringRewards } from "./search";

export function GatheringRewards({ group }: { group: GatheringGroup }) {
  const { cards, materials } = gatheringRewards(group);

  function items(rewards: GatheringGroup["rewards"]) {
    return <RewardItems items={rewards} anchorFor={dropAnchor} />;
  }

  return (
    <div className="grid min-w-0 gap-2">
      {group.activity !== "digging" && (
        <DropSummary
          groups={[group]}
          condition={gatheringCondition(group)}
          referenceSubject={gatheringTitle(group)}
        />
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
        items(cards.length ? cards : materials)
      )}
    </div>
  );
}

export function DropSummary({
  groups,
  condition,
  referenceSubject,
}: {
  groups: (GatheringGroup | GatheringSource)[];
  condition?: string;
  referenceSubject: string;
}) {
  const hasChance = groups.some(
    (group) => ("rewards" in group ? group.rewards[0] : group).probability !== null,
  );
  if (!condition && !hasChance) return null;
  const summary =
    condition && hasChance
      ? m.handbook_gathering_summary({ condition })
      : (condition ?? m.handbook_single_drop_chance());
  const reference = gatheringReference(groups);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 type-caption text-muted-foreground tabular-nums">
      <p className="text-pretty">{summary}</p>
      {reference && (
        <span className="inline-flex flex-wrap items-center gap-x-1.5">
          {reference.scope}
          <ReferenceBadge
            subject={`${reference.scope || referenceSubject} · ${m.handbook_single_drop_chance()}`}
            description={reference.description}
          />
        </span>
      )}
    </div>
  );
}

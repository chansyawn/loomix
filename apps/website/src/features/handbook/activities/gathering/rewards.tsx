import type { GatheringGroup, GatheringSource } from "@loomix/schema/website-resources";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { m } from "@/paraglide/messages.js";
import { RewardItems } from "../reward-items";
import { dropAnchor } from "./location";
import { gatheringCondition, gatheringTitle, probabilityReasons } from "./labels";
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

type DropGroup = GatheringGroup | GatheringSource;

export function DropSummary({
  groups,
  condition,
  referenceSubject,
}: {
  groups: DropGroup[];
  condition?: string;
  referenceSubject?: string;
}) {
  const hasChance = groups.some(
    (group) => ("rewards" in group ? group.rewards[0] : group).probability !== null,
  );
  if (!condition && !hasChance) return null;
  const summary =
    condition && hasChance
      ? m.handbook_gathering_summary({ condition })
      : (condition ?? m.handbook_single_drop_chance());
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 type-caption text-muted-foreground tabular-nums">
      <p className="text-pretty">{summary}</p>
      {referenceSubject && <DropReference groups={groups} subject={referenceSubject} />}
    </div>
  );
}

export function DropReference({ groups, subject }: { groups: DropGroup[]; subject: string }) {
  // 同一玩法的参考依据相同。只有部分行需要说明时，标清它们的名称。
  const marked = groups.filter((group) => group.probabilityReference);
  const reference = marked[0]?.probabilityReference;
  if (!reference) return null;
  const scope =
    marked.length < groups.length ? marked.map(gatheringTitle).join(m.list_separator()) : "";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 type-caption text-muted-foreground">
      {scope}
      <ReferenceBadge
        subject={`${scope || subject} · ${m.handbook_single_drop_chance()}`}
        description={probabilityReasons[reference]()}
      />
    </span>
  );
}

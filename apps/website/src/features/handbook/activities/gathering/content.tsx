import type { GatheringGroup } from "@loomix/schema/website-resources";
import { XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import type { ActivitySelection } from "../model";
import { groupGathering, selectGathering } from "./search";
import { gatheringAnchor } from "./location";
import { gatheringCondition, gatheringTitle } from "./labels";
import { DropSummary, GatheringRewards } from "./rewards";
import { GatheringComparison, type CardExpansion } from "./comparison";

export function GatheringContent({
  groups,
  selection,
  expansion,
  onClearDrop,
}: {
  groups: GatheringGroup[];
  selection: ActivitySelection;
  expansion: CardExpansion;
  onClearDrop: () => void;
}) {
  const { options, visible, selected, common } = selectGathering(groups, selection);
  const first = options[0];
  if (!first) return null;
  if (first.activity === "digging")
    return options.map((group) => (
      <section
        key={group.id}
        className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
      >
        <h3 data-activity-anchor={gatheringAnchor(group)} className="w-fit scroll-mt-2 type-name">
          {gatheringTitle(group)}
        </h3>
        <p className="type-body">{gatheringCondition(group)}</p>
        <GatheringRewards group={group} />
      </section>
    ));
  const countVaries = options.some(
    (group) => group.activity !== "digging" && group.gatherCount !== first.gatherCount,
  );
  const sections = groupGathering(visible, (group) => group.rewards.some((reward) => reward.card));
  return (
    <>
      <div className="flex min-h-7 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 empty:hidden">
        <DropSummary
          groups={visible}
          condition={countVaries ? undefined : gatheringCondition(first)}
          referenceSubject={first.activity === "mining" ? m.handbook_mining() : undefined}
        />
        {selected && (
          <Badge
            render={<button type="button" />}
            aria-label={m.remove_filter({ label: selected.name })}
            onClick={onClearDrop}
          >
            {selected.name}
            <XIcon aria-hidden data-icon="inline-end" />
          </Badge>
        )}
      </div>
      {Array.from(sections, ([showCards, rows]) => (
        <GatheringComparison
          key={showCards ? "cards" : "materials"}
          showCards={showCards}
          groups={rows}
          common={common}
          selected={selected}
          expansion={expansion}
          showCount={countVaries}
        />
      ))}
    </>
  );
}

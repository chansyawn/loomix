import type { GatheringGroup } from "@loomix/schema/website-resources";
import { XIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import type { ActivitySelection } from "../model";
import { groupGathering, selectGathering } from "./search";
import { gatheringAnchor } from "./location";
import { gatheringCondition, gatheringTitle } from "./labels";
import { GatheringRewards } from "./rewards";
import { GatheringComparison, type CardExpansion } from "./comparison";

export function GatheringContent({
  groups,
  selection,
  expansion,
  onSelect,
}: {
  groups: GatheringGroup[];
  selection: ActivitySelection;
  expansion: CardExpansion;
  onSelect: (selection: ActivitySelection) => void;
}) {
  const { activity } = selection;
  const { options, visible, selected, drops, common } = selectGathering(groups, selection);
  const first = options[0];
  if (!first) return null;
  if (activity === "digging")
    return options.map((group) => (
      <section
        key={group.id}
        className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
      >
        <h3 data-activity-anchor={gatheringAnchor(group)} className="w-fit scroll-mt-2 type-name">
          {gatheringTitle(group)}
        </h3>
        <p className="type-body">{gatheringCondition(group)}</p>
        <GatheringRewards group={group} explainChance={group === first} />
      </section>
    ));
  const countVaries = options.some(
    (group) =>
      group.activity !== "digging" &&
      first.activity !== "digging" &&
      group.gatherCount !== first.gatherCount,
  );
  const sections = groupGathering(visible, (group) => group.rewards.some((reward) => reward.card));
  const filter = m.handbook_drop_filter();
  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {!countVaries && <p className="type-body tabular-nums">{gatheringCondition(first)}</p>}
        <div className="flex max-w-full min-w-0 items-center gap-1.5">
          <span className="type-caption text-muted-foreground">{filter}</span>
          <Select
            value={selected?.id ?? 0}
            onValueChange={(value) => onSelect({ activity, drop: value || undefined })}
          >
            <SelectTrigger aria-label={filter} className="max-w-60 min-w-0 flex-1">
              <SelectValue>{selected?.name ?? m.scope_all()}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={0}>{m.scope_all()}</SelectItem>
                {drops.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {selected && (
            <Button
              size="sm"
              iconOnly
              aria-label={m.filter_clear_group({ label: filter })}
              onClick={() => onSelect({ activity })}
            >
              <XIcon aria-hidden />
            </Button>
          )}
        </div>
      </div>
      {Array.from(sections, ([showCards, rows], index) => (
        <GatheringComparison
          key={showCards ? "cards" : "materials"}
          showCards={showCards}
          groups={rows}
          common={common}
          selected={selected}
          expansion={expansion}
          showCount={countVaries}
          explain={index === 0}
        />
      ))}
      <p className="type-caption text-muted-foreground">{m.handbook_mighty_strike()}</p>
    </>
  );
}

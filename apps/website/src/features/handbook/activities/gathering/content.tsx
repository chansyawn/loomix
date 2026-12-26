import { ChevronRightIcon, XIcon } from "lucide-react";
import type { GatheringGroup } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { omnidexEntryLocation, plantDropsAnchor } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/lib/utils";
import { RewardItems } from "../reward-items";
import type { ActivitySelection } from "../model";
import { selectGathering } from "./selection";
import { gatheringCondition, gatheringTitle, probabilityReasons } from "./labels";

function GatheringRewards({ group, item }: { group: GatheringGroup; item?: number }) {
  const cards = group.rewards.filter((reward) => reward.card);
  const materials = group.rewards.filter((reward) => !reward.card);
  if (!cards.length || !materials.length)
    return <RewardItems items={group.rewards} itemId={item} />;
  return (
    <div className="grid min-w-0 gap-2">
      <div className="min-w-0">
        <h4 className="type-caption text-muted-foreground">{m.materials()}</h4>
        <RewardItems items={materials} itemId={item} />
      </div>
      <div className="min-w-0">
        <h4 className="type-caption text-muted-foreground">{m.inspo_card()}</h4>
        <RewardItems items={cards} itemId={item} />
      </div>
    </div>
  );
}

function GatheringHeader({ group, current }: { group: GatheringGroup; current: boolean }) {
  const title = gatheringTitle(group);
  const confirmation = group.probabilityConfirmation;
  const chance = m.handbook_single_drop_chance();
  return (
    <div className="grid min-w-0 gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="min-w-0 type-name">
          {group.activity === "felling" ? (
            <EntryLink
              {...omnidexEntryLocation(group)}
              hash={plantDropsAnchor}
              className="control-row -mx-2 inline-flex min-h-8 items-center gap-2 rounded-lg px-2 link-label"
            >
              <ResourceImage
                image={group.image}
                alt=""
                variant="sticker"
                className="size-8 shrink-0"
              />
              {title} <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
            </EntryLink>
          ) : (
            <span className={cn(current && "journal-marker")}>{title}</span>
          )}
        </h3>
        <p
          className={
            group.activity === "digging"
              ? "w-full type-body"
              : "type-caption text-muted-foreground tabular-nums"
          }
        >
          {gatheringCondition(group)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 type-caption text-muted-foreground">
        {chance}
        {confirmation.status !== "confirmed" && (
          <ConfirmationBadge
            status={confirmation.status}
            subject={`${title} · ${chance}`}
            description={probabilityReasons[confirmation.reason]()}
          />
        )}
      </div>
    </div>
  );
}

export function GatheringContent({
  groups,
  selection,
  onSelect,
}: {
  groups: GatheringGroup[];
  selection: ActivitySelection;
  onSelect: (selection: ActivitySelection) => void;
}) {
  const { activity, item, source } = selection;
  const { options, selected, reward } = selectGathering(groups, selection);
  if (!selected) return null;
  const trees = options.flatMap((group) => (group.activity === "felling" ? [group] : []));
  return (
    <>
      {reward && (
        <Button
          size="sm"
          className="h-auto min-h-8 w-fit max-w-full text-start wrap-anywhere whitespace-normal"
          aria-label={m.clear_filters()}
          onClick={() => onSelect({ activity })}
        >
          {reward.name} <XIcon aria-hidden data-icon="inline-end" />
        </Button>
      )}
      {trees.length > 1 && (
        <div className="grid grid-cols-2 gap-1 @sm/reader:grid-cols-3 @2xl/reader:grid-cols-4">
          {trees.map((tree) => (
            <button
              key={tree.id}
              type="button"
              className="control-row flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-start type-body wrap-anywhere focus-visible:control-focus-inset"
              aria-pressed={tree === selected}
              onClick={() => onSelect({ activity, source: tree.id, item })}
            >
              <ResourceImage
                image={tree.image}
                alt=""
                variant="sticker"
                className="size-8 shrink-0"
              />
              {tree.name}
            </button>
          ))}
        </div>
      )}
      {activity !== "digging" && (
        <p className="type-caption text-muted-foreground">{m.handbook_mighty_strike()}</p>
      )}
      {(trees.length ? [selected] : options).map((group) => {
        const current = group.id === source;
        return (
          <section
            key={group.id}
            data-current={current || undefined}
            className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
          >
            <GatheringHeader group={group} current={current} />
            <GatheringRewards group={group} item={item} />
          </section>
        );
      })}
    </>
  );
}

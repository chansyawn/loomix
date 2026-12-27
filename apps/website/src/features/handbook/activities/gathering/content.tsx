import { ChevronRightIcon } from "lucide-react";
import type { GatheringGroup } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { omnidexEntryLocation, plantDropsAnchor } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { RewardItems } from "../reward-items";
import type { ActivitySelection } from "../model";
import { selectGathering } from "./search";
import { dropAnchor, gatheringAnchor } from "./location";
import { gatheringCondition, gatheringTitle, probabilityReasons } from "./labels";

function GatheringRewards({ group }: { group: GatheringGroup }) {
  const cards = group.rewards.filter((reward) => reward.card);
  const materials = group.rewards.filter((reward) => !reward.card);
  if (!cards.length || !materials.length)
    return <RewardItems items={group.rewards} anchorFor={dropAnchor} />;
  return (
    <div className="grid min-w-0 gap-2">
      <div className="min-w-0">
        <h4 className="type-caption text-muted-foreground">{m.materials()}</h4>
        <RewardItems items={materials} anchorFor={dropAnchor} />
      </div>
      <div className="min-w-0">
        <h4 className="type-caption text-muted-foreground">{m.inspo_card()}</h4>
        <RewardItems items={cards} anchorFor={dropAnchor} />
      </div>
    </div>
  );
}

function GatheringHeader({ group }: { group: GatheringGroup }) {
  const title = gatheringTitle(group);
  const reference = group.probabilityReference;
  const chance = m.handbook_single_drop_chance();
  return (
    <div className="grid min-w-0 gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 data-activity-anchor={gatheringAnchor(group)} className="min-w-0 scroll-mt-2 type-name">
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
            title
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
      {group.rewards[0].probability !== null && (
        <div className="flex flex-wrap items-center gap-x-2 type-caption text-muted-foreground">
          {chance}
          {reference && (
            <ReferenceBadge
              subject={`${title} · ${chance}`}
              description={probabilityReasons[reference]()}
            />
          )}
        </div>
      )}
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
  const { activity } = selection;
  const { options, selected } = selectGathering(groups, selection);
  if (!selected) return null;
  const trees = options.flatMap((group) => (group.activity === "felling" ? [group] : []));
  return (
    <>
      {trees.length > 1 && (
        <div className="grid grid-cols-2 gap-1 @sm/reader:grid-cols-3 @2xl/reader:grid-cols-4">
          {trees.map((tree) => (
            <button
              key={tree.id}
              type="button"
              className="control-row flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-start type-body wrap-anywhere focus-visible:control-focus-inset"
              aria-pressed={tree === selected}
              onClick={() => onSelect({ activity: "felling", tree: tree.id })}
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
      {(trees.length ? [selected] : options).map((group) => (
        <section
          key={group.id}
          data-activity-selection={group.id === selection.tree || undefined}
          className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
        >
          <GatheringHeader group={group} />
          <GatheringRewards group={group} />
        </section>
      ))}
    </>
  );
}

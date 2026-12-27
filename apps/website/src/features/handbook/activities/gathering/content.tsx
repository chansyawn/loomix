import { ChevronRightIcon } from "lucide-react";
import type { GatheringGroup } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { omnidexEntryLocation, plantDropsAnchor } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import type { ActivitySelection } from "../model";
import { selectGathering } from "./search";
import { gatheringAnchor } from "./location";
import { gatheringCondition, gatheringTitle } from "./labels";
import { GatheringRewards } from "./rewards";

function GatheringHeader({ group }: { group: GatheringGroup }) {
  const title = gatheringTitle(group);
  return (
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
  const visible = trees.length ? [selected] : options;
  const firstWithChance = visible.find((group) => group.rewards[0].probability !== null);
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
      {visible.map((group) => (
        <section
          key={group.id}
          data-activity-selection={group.id === selection.tree || undefined}
          className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
        >
          <GatheringHeader group={group} />
          <GatheringRewards group={group} explainChance={group === firstWithChance} />
        </section>
      ))}
    </>
  );
}

import { ChevronRightIcon, XIcon } from "lucide-react";
import type { GatheringGroup } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { omnidexEntryLocation, plantDropsAnchor } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/lib/utils";
import { RewardItems } from "../reward-items";
import type { ActivitySelection } from "../model";
import { selectGathering } from "./selection";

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

function groupTitle(group: GatheringGroup) {
  if (group.name) return group.name;
  const materials = new Set(
    group.rewards.filter((entry) => !entry.card).map((entry) => entry.name),
  );
  if (group.rewards.some((entry) => entry.card)) materials.add(m.inspo_card());
  return [...materials].join(m.list_separator());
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
  const digging = activity === "digging";
  const felling = activity === "felling";
  return (
    <>
      {digging && <p className="type-body">{m.handbook_mound_description()}</p>}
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
      {felling && options.length > 1 && (
        <div className="grid grid-cols-2 gap-1 @sm/reader:grid-cols-3 @2xl/reader:grid-cols-4">
          {options.map((tree) => (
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
      <p className="type-caption text-muted-foreground">
        {digging ? m.handbook_dig_rules() : m.handbook_draw_rules()}
      </p>
      {(felling ? [selected] : options).map((group) => {
        const current = group.id === source;
        return (
          <section
            key={group.id}
            data-current={current || undefined}
            className="grid min-w-0 gap-2 border-t border-dashed pt-4"
          >
            <h3 className="type-name">
              {felling ? (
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
                  {group.name} <ChevronRightIcon aria-hidden className="size-4" />
                </EntryLink>
              ) : (
                <span className={cn(current && "journal-marker")}>{groupTitle(group)}</span>
              )}
            </h3>
            <GatheringRewards group={group} item={item} />
          </section>
        );
      })}
    </>
  );
}

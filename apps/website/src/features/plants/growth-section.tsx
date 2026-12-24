import { useRef, useState, type RefObject } from "react";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { relationGrid } from "@/features/entry-relations/grid";
import type { EntrySummary } from "@/features/omnidex/data/entry";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailSequence } from "@/features/wiki-pages/detail-page/sequence";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import type { GrowthGroup, GrowthStep } from "./growth";

function HarvestSticker({
  item,
  current,
  anchor,
}: {
  item: EntrySummary;
  current: boolean;
  anchor: RefObject<HTMLDivElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const label = `${m.harvestable()} · ${item.name}`;
  return (
    <span className="absolute inset-e-1.5 top-15 rounded-full">
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          render={
            current ? undefined : (
              <EntryLink
                {...omnidexEntryLocation(item)}
                className="rounded-full focus-visible:control-focus"
              />
            )
          }
          aria-label={label}
          aria-current={current ? "page" : undefined}
          aria-description={
            item.rarity === null
              ? undefined
              : m.rarity_label({ rarity: rarityNames[item.rarity]() })
          }
          closeOnClick={!current}
          onClick={current ? () => setOpen(true) : undefined}
          className="group grid size-8 place-items-center aria-[current=page]:cursor-help"
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none artwork-swatch scale-110 bg-background",
              !current && "artwork-bloom",
            )}
          />
          <ItemSticker item={item} interactive={!current} className="size-7" />
        </TooltipTrigger>
        <TooltipContent anchor={anchor} side="bottom" sideOffset={8}>
          {label}
        </TooltipContent>
      </Tooltip>
    </span>
  );
}

function GrowthCard({ item, currentId }: { item: GrowthStep; currentId: number }) {
  const card = useRef<HTMLDivElement>(null);
  const current = item.id === currentId;
  const currentHarvest = item.harvest?.id === currentId;
  const className = "flex min-w-0 flex-col items-center gap-1 rounded-xl text-center type-name";
  const content = (
    <>
      <ItemSticker
        item={item}
        compact={false}
        interactive={!current}
        className="size-22 max-w-full grid-cols-1"
      />
      <span className="max-w-full min-w-0 px-1 text-balance wrap-anywhere hyphens-auto">
        <span className={current ? "journal-marker font-bold" : "link-label"}>{item.name}</span>
      </span>
      {item.rarity !== null && (
        <span className="sr-only">{m.rarity_label({ rarity: rarityNames[item.rarity]() })}</span>
      )}
    </>
  );
  return (
    <div
      ref={card}
      className={cn(
        "relative mx-auto -my-1 w-[calc(100%-0.5rem)] max-w-28 rounded-xl py-1",
        (current || currentHarvest) && "bg-muted",
      )}
    >
      {current ? (
        <div aria-current="page" className={className}>
          {content}
        </div>
      ) : (
        <EntryLink
          {...omnidexEntryLocation(item)}
          className={cn("group focus-visible:control-focus", className)}
        >
          {content}
        </EntryLink>
      )}
      {item.harvest && (
        <HarvestSticker item={item.harvest} current={currentHarvest} anchor={card} />
      )}
    </div>
  );
}

function StageSequence({
  label,
  stages,
  currentId,
  ordered = true,
}: {
  label: string;
  stages: GrowthStep[];
  currentId: number;
  ordered?: boolean;
}) {
  return (
    <DetailSequence
      label={label}
      ordered={ordered}
      steps={stages.map((stage, index) => {
        const duplicate = stages.some(
          (other) => other.id !== stage.id && other.name === stage.name,
        );
        const item = duplicate ? { ...stage, name: `${stage.name} · ${index + 1}` } : stage;
        return {
          key: `${stage.id}-${index}`,
          content: <GrowthCard item={item} currentId={currentId} />,
        };
      })}
    />
  );
}

function GrowthStages({ group, currentId }: { group: GrowthGroup; currentId: number }) {
  const mature = group.kind === "sequence" ? group.mature : [];
  const regrowth = group.kind === "sequence" ? group.regrowth : [];
  const showHeadings = mature.length > 0 || regrowth.length > 0;
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-2">
        {showHeadings && <h3 className="type-name">{m.growth_process()}</h3>}
        <StageSequence
          label={showHeadings ? m.growth_process() : m.growth_stage()}
          stages={group.stages}
          currentId={currentId}
          ordered={group.kind === "sequence"}
        />
      </div>
      {mature.length > 0 && (
        <div className="grid min-w-0 gap-2">
          <h3 className="type-name">{m.mature_form()}</h3>
          <ul className={relationGrid.members}>
            {mature.map((item) => (
              <li key={item.id}>
                <ItemDisplayCard variant="member" item={item} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {regrowth.length > 0 && (
        <div className="grid min-w-0 gap-2">
          <h3 className="type-name">{m.regrowth()}</h3>
          <StageSequence label={m.regrowth()} stages={regrowth} currentId={currentId} />
        </div>
      )}
    </div>
  );
}

export function growthSections(groups: GrowthGroup[], currentId: number): DetailSection[] {
  if (!groups.length) return [];
  return [
    {
      id: "plant-growth-heading",
      title: m.growth_stage(),
      content: (
        <div className="grid min-w-0 gap-4">
          {groups.map((group) => (
            <div
              key={group.kind === "sequence" ? group.seed.id : group.stages[0].id}
              className="grid min-w-0 gap-2"
            >
              {groups.length > 1 && group.kind === "sequence" && (
                <h3 className="type-name">{m.seed_growth({ name: group.seed.name })}</h3>
              )}
              <GrowthStages group={group} currentId={currentId} />
            </div>
          ))}
        </div>
      ),
    },
  ];
}

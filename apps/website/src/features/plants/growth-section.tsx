import { m } from "@/paraglide/messages.js";
import type { GuideTarget } from "@/features/handbook/guide-pages";
import { EntryLink } from "@/features/entry-relations/links";
import { relationGrid } from "@/features/entry-relations/grid";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { ItemWithCornerSticker } from "@/features/omnidex/display/item-with-corner-sticker";
import { rarityNames } from "@/features/omnidex/display/rarity";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { DetailSequence } from "@/features/wiki-pages/detail-page/sequence";
import { cn } from "@/ui/lib/utils";
import type { GrowthGroup, GrowthStep } from "./growth";

function harvestLabel(item: GrowthStep) {
  return item.harvest ? `${m.harvestable()} · ${item.harvest.name}` : undefined;
}

function GrowthCard({ item, currentId }: { item: GrowthStep; currentId: number }) {
  const current = item.id === currentId;
  const currentHarvest = item.harvest?.id === currentId;
  const className = "flex min-w-0 flex-col items-center gap-1 rounded-xl text-center type-name";
  const content = (
    <>
      <ItemSticker
        item={item}
        compact={false}
        interactive={!current || !!item.harvest}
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
      className={cn(
        "mx-auto -my-1 w-[calc(100%-0.5rem)] max-w-28 rounded-xl py-1",
        (current || currentHarvest) && "bg-muted",
      )}
    >
      <ItemWithCornerSticker
        sticker={item.harvest}
        current={currentHarvest}
        label={harvestLabel(item)}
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
      </ItemWithCornerSticker>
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

function GrowthStages({
  group,
  currentId,
  matureAnchor,
}: {
  group: GrowthGroup;
  currentId: number;
  matureAnchor?: string;
}) {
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
          <h3
            id={matureAnchor}
            tabIndex={matureAnchor ? -1 : undefined}
            data-anchor-highlight={matureAnchor ? "" : undefined}
            className="w-fit type-name"
          >
            {m.mature_form()}
          </h3>
          <ul className={relationGrid.members}>
            {mature.map((item) => (
              <li key={item.id}>
                <ItemWithCornerSticker
                  sticker={item.harvest}
                  label={harvestLabel(item)}
                  current={item.harvest?.id === currentId}
                >
                  <ItemDisplayCard variant="member" item={item} />
                </ItemWithCornerSticker>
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

export function growthSections(
  groups: GrowthGroup[],
  currentId: number,
  guides: readonly GuideTarget[],
  matureAnchor?: string,
): DetailSection[] {
  if (!groups.length) return [];
  return [
    {
      id: "plant-growth-heading",
      title: m.growth_stage(),
      guides,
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
              <GrowthStages group={group} currentId={currentId} matureAnchor={matureAnchor} />
            </div>
          ))}
        </div>
      ),
    },
  ];
}

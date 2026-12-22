import { EntryLink, textLinkClass } from "@/features/entry-relations/links";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { OverflowList } from "@/ui/components/overflow-list";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { WideNameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { rarityNames } from "./display/rarity";
import {
  MissingCell,
  TextCell,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { itemLocation, omnidexEntryLocation, type ItemDestination } from "./entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { EntrySummary } from "./data/entry";

type OmnidexNameRecord = ItemDestination & EntrySummary;
type OmnidexNameLocation = React.ComponentProps<typeof EntryLink>;

export function omnidexColumnWidths() {
  const compact = [m.name(), m.rarity(), m.category(), m.belongs_to_series()].every(
    (heading) => heading.length <= 4,
  );
  return compact
    ? { name: 184, short: 80, attribute: 120, relation: 160, relations: 280 }
    : { name: 240, short: 120, attribute: 160, relation: 224, relations: 360 };
}

export function OmnidexNameCell({
  record,
  location = itemLocation(record),
  thumbnailSize,
  showRarity,
}: {
  record: OmnidexNameRecord;
  location?: OmnidexNameLocation | null;
  thumbnailSize?: "wide";
  showRarity?: boolean;
}) {
  return (
    <GameplayRelationItem
      variant="table"
      thumbnailSize={
        "kind" in record && record.kind === "decalGroupUnlock" ? "wide" : thumbnailSize
      }
      name={record.name}
      media={cardFaceMedia(record.image, record.card?.face)}
      rarity={record.rarity}
      showRarity={showRarity}
      destination={location ?? undefined}
    />
  );
}

export function omnidexNameColumn<T extends OmnidexNameRecord>(
  header = m.name(),
  thumbnailSize?: "wide",
  destination?: (record: T) => OmnidexNameLocation,
): ListColumn<T> {
  return {
    id: "name",
    header,
    width: omnidexColumnWidths().name,
    value: (record) => record.name,
    cell: (record) => (
      <OmnidexNameCell
        record={record}
        location={destination?.(record)}
        thumbnailSize={thumbnailSize}
      />
    ),
    skeleton:
      thumbnailSize === "wide" ? (
        <WideNameCellSkeleton />
      ) : (
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0" />
          <Skeleton className="h-4 w-24" />
        </div>
      ),
  };
}

export function nameWithRarityColumn<T extends OmnidexNameRecord>(): ListColumn<T> {
  return {
    id: "name",
    header: m.name(),
    width: omnidexColumnWidths().name,
    value: (record) => record.name,
    companion: {
      id: "rarity",
      header: m.rarity(),
      separator: "·",
      value: (record) => record.rarity,
    },
    cell: (record) => <OmnidexNameCell record={record} showRarity />,
    skeleton: (
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-10 shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    ),
  };
}

export function recordColumns<T extends OmnidexNameRecord>(
  thumbnailSize?: "wide",
  destination?: (record: T) => OmnidexNameLocation,
): ListColumn<T>[] {
  return [
    omnidexNameColumn<T>(m.name(), thumbnailSize, destination),
    {
      id: "rarity",
      header: m.rarity(),
      width: omnidexColumnWidths().short,
      value: (record) => record.rarity,
      cell: (record) => (
        <TextCell value={record.rarity === null ? null : rarityNames[record.rarity]()} />
      ),
      skeleton: <Skeleton className="h-5 w-14" />,
    },
  ];
}

export function membershipStatus(hasMemberships: boolean, complete: boolean, noun: string) {
  return hasMemberships
    ? undefined
    : complete
      ? m.no_membership({ group: noun })
      : m.members_unknown();
}

export function MembershipCell({
  groups,
  complete,
  noun,
}: {
  groups: readonly { id: number; name: string }[];
  complete: boolean;
  noun: string;
}) {
  const status = membershipStatus(groups.length > 0, complete, noun);
  if (status) {
    return complete ? (
      <MissingCell label={status} />
    ) : (
      <span className="text-muted-foreground">
        <OverflowText>{status}</OverflowText>
      </span>
    );
  }
  return (
    <OverflowList
      label={noun}
      items={groups}
      layout="wrap"
      getKey={(group) => group.id}
      renderItem={(group, mode) => {
        const destination = omnidexEntryLocation(group);
        if (mode === "expanded") {
          return (
            <EntryLink {...destination} className={textLinkClass}>
              {group.name}
            </EntryLink>
          );
        }
        return (
          <OverflowTooltip>
            <EntryLink
              {...destination}
              className={`block w-fit max-w-full min-w-0 ${textLinkClass}`}
            >
              <OverflowText lines={mode === "preview" ? 1 : 2}>{group.name}</OverflowText>
            </EntryLink>
          </OverflowTooltip>
        );
      }}
    />
  );
}

import { EntryLink, textLinkClass } from "@/features/entry-relations/links";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { WideNameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { rarityNames } from "./display/rarity";
import { TextCell, type ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { itemLocation, omnidexEntryLocation, type ItemDestination } from "./entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { EntrySummary } from "./data/entry";

type OmnidexNameRecord = ItemDestination & EntrySummary;
type OmnidexNameLocation = React.ComponentProps<typeof EntryLink>;

export function OmnidexNameCell({
  record,
  location = itemLocation(record),
  thumbnailSize,
}: {
  record: OmnidexNameRecord;
  location?: OmnidexNameLocation | null;
  thumbnailSize?: "wide";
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
    width: 200,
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

export function recordColumns<T extends OmnidexNameRecord>(
  thumbnailSize?: "wide",
  destination?: (record: T) => OmnidexNameLocation,
): ListColumn<T>[] {
  return [
    omnidexNameColumn<T>(m.name(), thumbnailSize, destination),
    {
      id: "rarity",
      header: m.rarity(),
      width: 112,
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
  return status ? (
    <span className="text-muted-foreground">{status}</span>
  ) : (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {groups.map((group) => (
        <EntryLink
          key={group.id}
          {...omnidexEntryLocation(group)}
          className={`truncate ${textLinkClass}`}
        >
          {group.name}
        </EntryLink>
      ))}
    </div>
  );
}

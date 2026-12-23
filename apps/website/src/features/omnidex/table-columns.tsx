import { m } from "@/paraglide/messages.js";
import type { EntryLink } from "@/features/entry-relations/links";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { NameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { EntrySummary } from "./data/entry";
import { itemLocation, type ItemDestination } from "./entry-location";

type OmnidexNameRecord = ItemDestination & EntrySummary;
type OmnidexNameLocation = React.ComponentProps<typeof EntryLink>;

export function OmnidexNameCell({
  record,
  note,
  location = itemLocation(record),
  thumbnailSize,
  showRarity,
  image = record.image,
}: {
  record: OmnidexNameRecord;
  note?: string;
  location?: OmnidexNameLocation | null;
  thumbnailSize?: "wide";
  showRarity?: boolean;
  image?: string | null;
}) {
  return (
    <GameplayRelationItem
      layout="primary"
      thumbnailSize={
        "kind" in record && record.kind === "decalGroupUnlock" ? "wide" : thumbnailSize
      }
      name={record.name}
      note={note}
      media={cardFaceMedia(image, record.card?.face)}
      rarity={record.rarity}
      showRarity={showRarity}
      destination={location ?? undefined}
    />
  );
}

export function omnidexNameColumn<T extends OmnidexNameRecord>({
  header = m.name(),
  showRarity = true,
  thumbnailSize,
  destination,
  fallbackImage,
}: {
  header?: string;
  showRarity?: boolean;
  thumbnailSize?: "wide";
  destination?: (record: T) => OmnidexNameLocation;
  fallbackImage?: (record: T) => string | null | undefined;
} = {}): ListColumn<T> {
  return {
    id: "name",
    header,
    width: "name",
    value: (record) => record.name,
    companion: showRarity
      ? { id: "rarity", header: m.rarity(), separator: "·", value: (record) => record.rarity }
      : undefined,
    cell: (record) => (
      <OmnidexNameCell
        record={record}
        location={destination?.(record)}
        thumbnailSize={thumbnailSize}
        showRarity={showRarity}
        image={record.image ?? fallbackImage?.(record)}
      />
    ),
    skeleton: <NameCellSkeleton thumbnailSize={thumbnailSize} showRarity={showRarity} />,
  };
}

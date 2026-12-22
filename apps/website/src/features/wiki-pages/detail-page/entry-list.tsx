import { EntryLink } from "@/features/entry-relations/links";
import { OverflowList } from "@/ui/components/overflow-list";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { DetailEntry } from "./field-model";

function EntryContent({
  entry,
  mode,
}: {
  entry: DetailEntry;
  mode?: "single" | "preview" | "expanded";
}) {
  const { name, image, destination, note, links } = entry;
  return (
    <>
      <GameplayRelationItem
        name={name}
        media={cardFaceMedia(image, entry.cardFace)}
        destination={destination}
        note={note}
        rarity={entry.rarity}
        thumbnailSize={entry.thumbnailSize}
        variant={mode === "expanded" ? "popover" : "inline"}
        lines={mode === "preview" ? 1 : undefined}
      />
      {links?.map(({ id, name, destination }) => (
        <EntryLink key={id} {...destination} className="inline-link type-caption">
          {name}
        </EntryLink>
      ))}
    </>
  );
}

export function EntryList({ entries, label }: { entries: readonly DetailEntry[]; label?: string }) {
  return (
    <ul aria-label={label} className="flex flex-wrap items-start gap-x-4 gap-y-1">
      {entries.map((entry) => (
        <li
          key={entry.key}
          className="flex min-h-8 max-w-full min-w-0 flex-wrap items-center gap-x-2"
        >
          <EntryContent entry={entry} />
        </li>
      ))}
    </ul>
  );
}

export function InlineEntryList({
  entries,
  label,
}: {
  entries: readonly DetailEntry[];
  label: string;
}) {
  return (
    <OverflowList
      label={label}
      items={entries}
      lines={1}
      layout={
        entries.some((entry) => entry.note || entry.links?.length || entry.thumbnailSize === "wide")
          ? "list"
          : "grid"
      }
      getKey={(entry) => entry.key}
      renderItem={(entry, mode) => <EntryContent entry={entry} mode={mode} />}
    />
  );
}

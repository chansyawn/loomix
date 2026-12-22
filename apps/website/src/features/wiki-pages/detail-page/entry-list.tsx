import { EntryLink, textLinkClass } from "@/features/entry-relations/links";
import { OverflowList } from "@/ui/components/overflow-list";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { DetailEntry } from "./field-model";

function EntryContent({ entry, expanded }: { entry: DetailEntry; expanded?: boolean }) {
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
        variant={expanded ? "popover" : "inline"}
      />
      {links?.map(({ id, name, destination }) => (
        <EntryLink key={id} {...destination} className={`text-xs/6 ${textLinkClass}`}>
          {name}
        </EntryLink>
      ))}
    </>
  );
}

export function EntryList({ entries }: { entries: readonly DetailEntry[] }) {
  return (
    <ul className="flex flex-wrap items-start gap-x-4">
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
      renderItem={(entry, mode) => <EntryContent entry={entry} expanded={mode === "expanded"} />}
    />
  );
}

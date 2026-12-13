import { m } from "@/paraglide/messages.js";
import { EntryLink, textLinkClass } from "@/features/entry-relations/links";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover";
import { cn } from "@/ui/lib/utils";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { DetailEntry } from "./field-model";
import { visibleEntryCount } from "./visible-entry-count";

function EntryContent({ entry }: { entry: DetailEntry }) {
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
        variant="inline"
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
  const rowRef = useRef<HTMLUListElement>(null);
  const moreRef = useRef<HTMLLIElement>(null);
  const [visibleCount, setVisibleCount] = useState(entries.length);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const more = moreRef.current;
    if (!row || !more) return;
    const items = Array.from(row.children).filter((item) => item !== more);
    const measure = () => {
      setVisibleCount(
        visibleEntryCount(
          items.map((item) => item.getBoundingClientRect().width),
          row.getBoundingClientRect().width,
          parseFloat(getComputedStyle(row).columnGap),
          more.getBoundingClientRect().width,
        ),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [row, more, ...items]) observer.observe(element);
    return () => observer.disconnect();
  }, [entries]);

  const remaining = entries.slice(visibleCount);
  const moreLabel = m.entry_more({ label, count: remaining.length });
  return (
    <ul ref={rowRef} className="flex items-center gap-x-4 overflow-x-clip">
      {entries.map((entry, index) => (
        <li
          key={entry.key}
          inert={index >= visibleCount}
          className={cn(
            "flex w-max shrink-0 items-center gap-x-2",
            index >= visibleCount && "invisible order-last",
          )}
        >
          <EntryContent entry={entry} />
        </li>
      ))}
      <li ref={moreRef} aria-hidden={!remaining.length || undefined} className="w-9 shrink-0">
        {remaining.length > 0 && (
          <Popover>
            <PopoverTrigger
              openOnHover
              aria-label={moreLabel}
              render={<Button variant="secondary" size="xs" className="w-full" />}
            >
              +{remaining.length}
            </PopoverTrigger>
            <PopoverContent
              aria-label={moreLabel}
              align="start"
              className="max-h-(--available-height) w-max max-w-[min(24rem,var(--available-width))] overflow-y-auto"
            >
              <EntryList entries={remaining} />
            </PopoverContent>
          </Popover>
        )}
      </li>
    </ul>
  );
}

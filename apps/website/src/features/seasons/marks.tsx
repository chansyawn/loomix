import type { ReactNode } from "react";
import { EntryLink, TagLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { markLocation } from "./search";
import type { SeasonTagged } from "./relations";

export function SeasonTags({ themeSeasons }: SeasonTagged) {
  if (!themeSeasons?.length) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {themeSeasons.map((mark) => (
        <TagLink key={mark.id} name={mark.name} destination={markLocation(mark)} />
      ))}
    </span>
  );
}

export function SeasonMarked({
  themeSeasons,
  children,
  table = false,
}: SeasonTagged & { children: ReactNode; table?: boolean }) {
  if (!themeSeasons?.length) return children;
  return (
    <div
      className={
        table ? "flex min-w-0 items-center gap-1" : "@container/season-mark relative min-w-0"
      }
    >
      {children}
      <div
        className={
          table
            ? "ms-auto flex max-w-[45%] shrink-0 flex-wrap justify-end gap-1"
            : "absolute inset-s-0 top-0 flex max-w-full flex-wrap gap-1"
        }
      >
        {themeSeasons.map((mark) => (
          <EntryLink
            key={mark.id}
            {...markLocation(mark)}
            title={mark.name}
            aria-label={mark.name}
            className="flex min-h-7 max-w-full min-w-7 items-center justify-center gap-1 rounded-full border bg-card px-1 type-caption shadow-paper hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            {mark.image && (
              <ResourceImage
                image={mark.image}
                variant="sticker"
                alt=""
                className="size-5 shrink-0"
              />
            )}
            {!mark.image && <span className="truncate px-0.5">{mark.name}</span>}
            {!table && mark.image && (
              <span className="hidden truncate px-0.5 @min-[14rem]/season-mark:inline">
                {mark.name}
              </span>
            )}
          </EntryLink>
        ))}
      </div>
    </div>
  );
}

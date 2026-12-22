import { m } from "@/paraglide/messages.js";
import { cardLink, cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { EntryLink } from "@/features/entry-relations/links";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { omnidexEntryLocation } from "../entry-location";

const seriesAspect = 7 / 4;
const captionHeightRem = 3.5;
const coverClass = "relative isolate overflow-hidden rounded-3xl bg-muted";
const titleClass = "flex items-center justify-center px-2";
const titleStyle = { height: `${captionHeightRem}rem` };

export function CollectionDisplayCard({
  collection,
  cover,
  memberCount,
  aspectRatio = seriesAspect,
}: {
  collection: { id: number; name: string };
  cover: ReactNode;
  memberCount: number | null;
  aspectRatio?: number;
}) {
  return (
    <OverflowTooltip>
      <EntryLink
        {...omnidexEntryLocation(collection)}
        className={`block min-w-0 rounded-3xl text-center ${cardLink}`}
      >
        <div className={coverClass} style={{ aspectRatio }}>
          <div aria-hidden="true" className="absolute inset-0">
            {cover}
          </div>
          {memberCount === null ? null : (
            <span className="absolute bottom-2 left-3 rounded-full bg-[#403931]/90 px-2.5 py-0.5 text-xs/5 font-semibold text-[#fff5d2] tabular-nums">
              {m.collection_size({ count: memberCount })}
            </span>
          )}
        </div>
        <div className={titleClass} style={titleStyle}>
          <h2 className={`min-w-0 font-heading text-base/6 font-semibold ${cardTitle}`}>
            <OverflowText>{collection.name}</OverflowText>
          </h2>
        </div>
      </EntryLink>
    </OverflowTooltip>
  );
}

export function collectionPresentation(aspectRatio: number) {
  return {
    grid: wideGrid,
    virtualCardSize: { aspectRatio, captionHeightRem },
    card: (
      <div aria-hidden="true">
        <div className={coverClass} style={{ aspectRatio }}>
          <Skeleton className="size-full" />
        </div>
        <div className={titleClass} style={titleStyle}>
          <Skeleton className="h-5 w-3/5" />
        </div>
      </div>
    ),
  };
}

export const collectionDisplayPresentation = collectionPresentation(seriesAspect);

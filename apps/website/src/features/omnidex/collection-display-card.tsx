import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { CardCaption, cardCaptionClass } from "@/features/wiki-pages/list-page/card-caption";
import { catalogEntryLocation } from "./entry-location";
import { useOmnidexOrigin } from "./navigation";

const cardSize = { aspectRatio: 7 / 4, captionHeightRem: 3.25 };
const coverClass = "relative isolate overflow-hidden rounded-3xl bg-muted";
const coverStyle = { aspectRatio: cardSize.aspectRatio };
const titleStyle = { height: `${cardSize.captionHeightRem}rem` };

export function CollectionDisplayCard({
  collection,
  cover,
  memberCount,
  unit,
}: {
  collection: { id: number; name: string };
  cover: ReactNode;
  memberCount: number | null;
  unit: string;
}) {
  const origin = useOmnidexOrigin();

  return (
    <Link
      {...catalogEntryLocation(collection)}
      state={{ omnidexOrigin: origin }}
      className="block min-w-0 rounded-3xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className={coverClass} style={coverStyle}>
        <div aria-hidden="true" className="absolute inset-0">
          {cover}
        </div>
      </div>
      <div className={cardCaptionClass} style={titleStyle}>
        <CardCaption
          name={collection.name}
          summary={memberCount === null ? null : `${memberCount} ${unit}`}
        />
      </div>
    </Link>
  );
}

export const collectionDisplayPresentation = {
  grid: wideGrid,
  virtualCardSize: cardSize,
  card: (
    <div aria-hidden="true">
      <div className={coverClass} style={coverStyle}>
        <Skeleton className="size-full" />
      </div>
      <div className={`${cardCaptionClass} gap-1`} style={titleStyle}>
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  ),
};

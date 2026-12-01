import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import { wideGrid, type GridLayout } from "../list-page/grid-layout";
import { catalogEntryLocation } from "./entry-location";
import { useOmnidexOrigin } from "./navigation";

const coverClass = "relative isolate aspect-7/4 overflow-hidden rounded-3xl bg-muted";
const titleClass = "flex h-9 items-center justify-center px-2";

const collectionGrid: GridLayout = {
  ...wideGrid(36),
  estimateHeight: (width) => (width * 4) / 7 + 36,
};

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
      <div className={coverClass}>
        <div aria-hidden="true" className="absolute inset-0">
          {cover}
        </div>
        {memberCount === null ? null : (
          <span className="absolute bottom-2 left-3 rounded-full bg-[#403931]/90 px-2.5 py-0.5 text-xs/5 font-semibold text-[#fff5d2] tabular-nums">
            {memberCount} {unit}
          </span>
        )}
      </div>
      <div className={titleClass}>
        <h2 className="truncate font-heading text-base/6 font-semibold" title={collection.name}>
          {collection.name}
        </h2>
      </div>
    </Link>
  );
}

export const collectionDisplayPresentation = {
  grid: collectionGrid,
  card: (
    <div aria-hidden="true">
      <div className={coverClass}>
        <Skeleton className="size-full" />
      </div>
      <div className={titleClass}>
        <Skeleton className="h-5 w-3/5" />
      </div>
    </div>
  ),
};

import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { WideNameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import {
  textColumn,
  tableLinkClassName,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { ResourceImage } from "@/features/resources/resource-image";
import { Skeleton } from "@/ui/components/skeleton";
import type { StarseaSearch } from "./search";
import type { StarseaIslet } from "./view";

type Origin = { search: StarseaSearch; index: number };

const cardClass = "starsea-card-base min-w-0 text-[#fff7e6]";
const coverClass = "starsea-cover-mask col-start-2 row-start-2 aspect-auto min-h-0 min-w-0";
const captionClass =
  "col-start-2 row-start-3 flex min-w-0 items-center justify-center px-2 text-center";

export const starseaListPresentation = () => ({
  toolbar: { title: m.nav_starsea(), searchLabel: m.islet_search(), placeholder: m.islet_hint() },
  choice: { label: m.starsea_filter(), allLabel: m.all_starsea() },
  grid: wideGrid,
  card: (
    <div aria-hidden="true" className={cardClass}>
      <div className={`${coverClass} overflow-hidden bg-muted`}>
        <Skeleton className="size-full" />
      </div>
      <div className={captionClass}>
        <Skeleton className="h-5 w-3/5" />
      </div>
    </div>
  ),
});

function regionNames(islet: StarseaIslet) {
  return islet.regions.map(({ name }) => name).join(m.list_separator());
}

function IsletLink({
  islet,
  origin,
  className,
  children,
}: {
  islet: StarseaIslet;
  origin?: Origin;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Link
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      state={origin && { starseaOrigin: origin }}
      className={className}
    >
      {children ?? islet.name}
    </Link>
  );
}

export function IsletCard({ islet, origin }: { islet: StarseaIslet; origin: Origin }) {
  return (
    <IsletLink
      islet={islet}
      origin={origin}
      className={`${cardClass} outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <ResourceImage
        image={islet.image}
        alt=""
        variant={islet.illustrated ? "cover" : "tile"}
        className={coverClass}
      />
      <h2 className={`${captionClass} font-heading text-base/6 font-semibold`} title={islet.name}>
        <span className="line-clamp-2 wrap-anywhere">{islet.name}</span>
      </h2>
    </IsletLink>
  );
}

export function isletColumns(origin?: Origin): ListColumn<StarseaIslet>[] {
  return [
    {
      id: "name",
      header: m.search_islet(),
      width: 210,
      skeleton: <WideNameCellSkeleton />,
      cell: (islet) => (
        <div className="flex min-w-0 items-center gap-2">
          <ResourceImage
            image={islet.image}
            alt=""
            variant="thumbnail"
            className="aspect-2/1 w-12 shrink-0 rounded-md"
          />
          <IsletLink islet={islet} origin={origin} className={tableLinkClassName} />
        </div>
      ),
    },
    textColumn("region", m.starsea_region(), 160, regionNames),
  ];
}

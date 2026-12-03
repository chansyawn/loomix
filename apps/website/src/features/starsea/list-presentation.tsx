import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CardCaption, cardCaptionClass } from "@/features/wiki-pages/list-page/card-caption";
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

const cardClass =
  "block min-w-0 overflow-hidden rounded-2xl bg-[#5b554c] px-1.5 pt-1.5 text-[#fff7e6] dark:bg-[#51463c]";
const coverClass = "aspect-2/1 w-full rounded-xl";
const captionClass = `h-11 text-center ${cardCaptionClass}`;

export const starseaListPresentation = {
  toolbar: { title: "星海", searchLabel: "搜索星屿名", placeholder: "搜索星屿名或拼音…" },
  choice: { label: "星海区域筛选", allLabel: "全部星海" },
  grid: wideGrid,
  card: (
    <div aria-hidden="true" className={cardClass}>
      <div className={`${coverClass} overflow-hidden bg-muted`}>
        <Skeleton className="size-full" />
      </div>
      <div className={`${captionClass} gap-1`}>
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  ),
};

function regionNames(islet: StarseaIslet) {
  return islet.regions.map(({ name }) => name).join("、");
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
      to="/starsea/islets/$id"
      params={{ id: String(islet.id) }}
      state={origin && { starseaOrigin: origin }}
      className={className}
      title={children ? undefined : islet.name}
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
        name=""
        variant={islet.illustrated ? "cover" : "tile"}
        className={coverClass}
      />
      <div className={captionClass}>
        <CardCaption name={islet.name} summary={regionNames(islet)} />
      </div>
    </IsletLink>
  );
}

export function isletColumns(origin?: Origin): ListColumn<StarseaIslet>[] {
  return [
    {
      id: "name",
      header: "星屿",
      width: 210,
      skeleton: <WideNameCellSkeleton />,
      cell: (islet) => (
        <div className="flex min-w-0 items-center gap-2">
          <ResourceImage
            image={islet.image}
            name=""
            variant="thumbnail"
            className="aspect-2/1 w-12 shrink-0 rounded-md"
          />
          <IsletLink islet={islet} origin={origin} className={tableLinkClassName} />
        </div>
      ),
    },
    textColumn("region", "所属星海区域", 160, regionNames),
    textColumn("galaxies", "星系", 128, (islet) =>
      [...new Set(islet.regions.map(({ galaxyName }) => galaxyName).filter(Boolean))].join("、"),
    ),
  ];
}

import { cardLink, illustratedTitle } from "@/features/wiki-pages/list-page/card-styles";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { WideNameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { textColumn, type ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { ResourceImage } from "@/features/resources/resource-image";
import { Skeleton } from "@/ui/components/skeleton";
import type { StarseaIslet } from "./view";
import type { IsletResult } from "./query";
import { isletCategory } from "./category";

const cardClass = "starsea-card-base min-w-0 text-[#fff7e6]";
const coverClass = "starsea-cover-mask col-start-2 row-start-2 aspect-auto min-h-0 min-w-0";
const captionClass =
  "col-start-2 row-start-3 flex min-w-0 items-center justify-center px-2 text-center";

export const starseaListPresentation = () => ({
  toolbar: { title: m.nav_starsea(), searchLabel: m.islet_search(), placeholder: m.islet_hint() },
  choice: { label: m.starsea_filter(), allLabel: m.all_starsea() },
  grid: wideGrid,
  card: (
    <div aria-hidden="true">
      <div className={cardClass}>
        <div className={`${coverClass} overflow-hidden bg-muted`}>
          <Skeleton className="size-full" />
        </div>
        <div className={captionClass}>
          <Skeleton className="h-5 w-3/5" />
        </div>
      </div>
      <Skeleton className="mx-auto mt-1 h-6 w-24" />
    </div>
  ),
});

function regionNames(islet: StarseaIslet) {
  return islet.regions.map(({ name }) => name).join(m.list_separator());
}

function IsletType({ islet }: { islet: StarseaIslet }) {
  return (
    <span className="flex min-w-0 items-center gap-1 text-sm wrap-anywhere">
      {islet.icon && (
        <ResourceImage image={islet.icon} alt="" variant="thumbnail" className="size-6 shrink-0" />
      )}
      {isletCategory(islet)}
    </span>
  );
}

function Matches({ islet }: { islet: IsletResult }) {
  if (!islet.matches.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {islet.matches.slice(0, 3).map((item) => (
        <span key={item.id} className="flex min-w-0 items-center gap-1 wrap-anywhere">
          <ResourceImage
            image={item.image}
            alt=""
            variant="thumbnail"
            className="size-5 shrink-0"
          />
          {item.name}
        </span>
      ))}
      {islet.matches.length > 3 && (
        <span
          title={islet.matches
            .slice(3)
            .map((item) => item.name)
            .join(m.list_separator())}
        >
          +{islet.matches.length - 3}
        </span>
      )}
    </span>
  );
}

export function IsletCard({ islet }: { islet: IsletResult }) {
  return (
    <EntryLink
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      className={`flex min-w-0 flex-col items-center gap-1 ${cardLink}`}
    >
      <div className={`${cardClass} w-full`}>
        <ResourceImage
          image={islet.image}
          alt=""
          variant={islet.illustrated ? "cover" : "tile"}
          className={coverClass}
        />
        <h2
          className={`${captionClass} ${illustratedTitle} font-heading text-base/6 font-semibold`}
          title={islet.name}
        >
          <span className="line-clamp-2 wrap-anywhere">{islet.name}</span>
        </h2>
      </div>
      <IsletType islet={islet} />
      <Matches islet={islet} />
    </EntryLink>
  );
}

export function isletColumns(): ListColumn<IsletResult>[] {
  return [
    {
      id: "name",
      header: m.search_islet(),
      width: 210,
      skeleton: <WideNameCellSkeleton />,
      cell: (islet) => (
        <>
          <GameplayRelationItem
            variant="table"
            name={islet.name}
            media={islet.image}
            thumbnailSize="wide"
            destination={{ to: "/islets/$id", params: { id: String(islet.id) } }}
          />
          <Matches islet={islet} />
        </>
      ),
    },
    { id: "category", header: m.type(), width: 150, cell: (islet) => <IsletType islet={islet} /> },
    textColumn("region", m.starsea_region(), 160, regionNames),
  ];
}

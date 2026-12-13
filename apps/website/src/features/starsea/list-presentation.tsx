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

export function IsletCard({ islet }: { islet: StarseaIslet }) {
  return (
    <EntryLink
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      className={`${cardClass} ${cardLink}`}
    >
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
    </EntryLink>
  );
}

export function isletColumns(): ListColumn<StarseaIslet>[] {
  return [
    {
      id: "name",
      header: m.search_islet(),
      width: 210,
      skeleton: <WideNameCellSkeleton />,
      cell: (islet) => (
        <GameplayRelationItem
          variant="table"
          name={islet.name}
          media={islet.image}
          thumbnailSize="wide"
          destination={{ to: "/islets/$id", params: { id: String(islet.id) } }}
        />
      ),
    },
    textColumn("region", m.starsea_region(), 160, regionNames),
  ];
}

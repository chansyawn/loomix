import { PawPrintIcon, SearchIcon } from "lucide-react";
import { cardLink, cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { Skeleton } from "@/ui/components/skeleton";
import type { IsletResult } from "./query";

const cardClass =
  "@container block min-w-0 overflow-hidden rounded-2xl border bg-card p-1 text-card-foreground shadow-xs";
const coverClass = "aspect-[2.1] w-full";
const iconClass = "size-6 shrink-0 [&_img]:brightness-0 [&_img]:opacity-75 [&_img]:sepia";

export const starseaListPresentation = () => ({
  toolbar: { title: m.nav_starsea(), searchLabel: m.islet_search(), placeholder: m.islet_hint() },
  grid: wideGrid,
  card: (
    <div aria-hidden="true" className={cardClass}>
      <Skeleton className={coverClass} />
      <Skeleton className="m-2 h-5 w-3/5" />
      <Skeleton className="mx-2 mb-1 h-7 w-4/5" />
    </div>
  ),
});

function names(entries: { name: string }[]) {
  return entries.map((entry) => entry.name).join(m.list_separator());
}

function TypeIcon({ islet }: { islet: IsletResult }) {
  return <ResourceImage image={islet.icon} alt="" variant="thumbnail" className={iconClass} />;
}

function CardSummary({ islet }: { islet: IsletResult }) {
  const { matches, specialties, neighbors, creatures } = islet;
  const [first] = matches;
  if (first)
    return (
      <span className="flex min-w-0 flex-1 items-center gap-1 text-primary" title={names(matches)}>
        <ResourceImage image={first.image} alt="" variant="thumbnail" className="size-6 shrink-0" />
        <span className="truncate">{first.name}</span>
        <span className="ms-auto flex shrink-0 items-center gap-1">
          <SearchIcon className="size-3" aria-hidden />
          <span className="sr-only">{m.matching_items()}</span>
          {formatCount(matches.length)}
        </span>
      </span>
    );
  if (!islet.exploration && neighbors.length)
    return (
      <span title={names(neighbors)} className="flex min-w-0 items-center gap-1">
        {neighbors.slice(0, 2).map((neighbor) => (
          <ResourceImage
            key={neighbor.id}
            image={neighbor.image}
            alt=""
            variant="thumbnail"
            className="size-7 shrink-0 rounded-full bg-muted"
          />
        ))}
        <span className="truncate">{names(neighbors)}</span>
      </span>
    );
  return (
    <>
      <span className="flex min-w-0 items-center" title={names(specialties)}>
        {specialties.slice(0, 3).map((item) => (
          <ResourceImage
            key={item.id}
            image={item.image}
            alt={item.name}
            variant="thumbnail"
            className="size-5 min-w-0 @min-[185px]:size-7"
          />
        ))}
        {specialties.length > 3 && (
          <span className="shrink-0">+{formatCount(specialties.length - 3)}</span>
        )}
      </span>
      {creatures.length > 0 && (
        <span className="ms-auto flex shrink-0 items-center gap-1" title={m.nav_creatures()}>
          <PawPrintIcon className="size-3.5 @min-[230px]:hidden" aria-hidden />
          <span className="sr-only @min-[230px]:not-sr-only">{m.nav_creatures()}</span>
          {formatCount(creatures.length)}
        </span>
      )}
    </>
  );
}

export function IsletCard({ islet, showRegion }: { islet: IsletResult; showRegion: boolean }) {
  return (
    <EntryLink
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      className={`${cardClass} ${cardLink} hover:border-primary/50`}
    >
      <div className="relative overflow-hidden rounded-xl">
        <ResourceImage
          image={islet.image}
          alt=""
          variant={islet.illustrated ? "cover" : "tile"}
          className={`${coverClass} ${islet.illustrated ? "bg-muted" : "bg-[#34435c]"}`}
        />
        {islet.icon && islet.illustrated && (
          <span className="absolute inset-s-0 top-0 rounded-ee-2xl bg-[#fff6dc] p-1.5 shadow-xs">
            <TypeIcon islet={islet} />
          </span>
        )}
        {showRegion && (
          <span
            title={names(islet.regions)}
            className="absolute inset-e-1 bottom-1 max-w-[90%] truncate rounded-lg bg-black/70 px-1.5 py-0.5 text-xs text-white"
          >
            {names(islet.regions)}
          </span>
        )}
      </div>
      <div className="p-1 @min-[185px]:px-2">
        <h2
          className={`${cardTitle} truncate font-heading text-sm/6 font-semibold @min-[185px]:text-base/6`}
          title={islet.name}
        >
          {islet.name}
        </h2>
        <div className="mt-1 flex h-7 min-w-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">
          <CardSummary islet={islet} />
        </div>
      </div>
    </EntryLink>
  );
}

export function isletColumns(showRegion: boolean): ListColumn<IsletResult>[] {
  return [
    {
      id: "name",
      header: m.search_islet(),
      width: 190,
      cell: (islet) => (
        <EntryLink
          to="/islets/$id"
          params={{ id: String(islet.id) }}
          className="flex items-center gap-2 rounded-md whitespace-normal hover:text-primary focus-visible:outline-2"
        >
          {islet.icon && (
            <span className="shrink-0 rounded-xl bg-[#fff6dc] p-1">
              <TypeIcon islet={islet} />
            </span>
          )}
          <span className="min-w-0 wrap-anywhere">
            <span className="font-medium">{islet.name}</span>
            {showRegion && (
              <span className="block text-xs text-muted-foreground">{names(islet.regions)}</span>
            )}
          </span>
        </EntryLink>
      ),
    },
    {
      id: "relations",
      header: `${m.islet_specialty_heading()} / ${m.encounter_neighbors()}`,
      width: 290,
      cell: (islet) => (
        <div className="wrap-anywhere whitespace-normal">
          {names(islet.specialties)}
          {islet.neighbors.length > 0 && <div>{names(islet.neighbors)}</div>}
          {!islet.specialties.length && !islet.neighbors.length && "—"}
          {islet.matches.length > 0 && (
            <div className="mt-1 text-xs font-medium text-primary" title={names(islet.matches)}>
              <SearchIcon aria-hidden className="me-1 inline size-3" />
              {names(islet.matches.slice(0, 3))}
              {islet.matches.length > 3 && ` +${formatCount(islet.matches.length - 3)}`}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "creatures",
      header: m.nav_creatures(),
      width: 110,
      cell: ({ creatures }) =>
        creatures.length ? (
          <details className="whitespace-normal">
            <summary className="cursor-pointer font-medium tabular-nums">
              {formatCount(creatures.length)}
            </summary>
            <div className="mt-1 text-xs wrap-anywhere">{names(creatures)}</div>
          </details>
        ) : (
          "—"
        ),
    },
    {
      id: "condition",
      header: m.islet_condition(),
      width: 165,
      cell: ({ requiredDistinctVisits }) => (
        <span className="wrap-anywhere whitespace-normal">
          {requiredDistinctVisits ? m.islet_visits({ count: requiredDistinctVisits }) : "—"}
        </span>
      ),
    },
  ];
}

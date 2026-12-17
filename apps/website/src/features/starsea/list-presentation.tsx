import { cardLink, cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import {
  RelationIconGroup,
  RelationIconStack,
} from "@/features/entry-relations/relation-icon-group";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import { Skeleton } from "@/ui/components/skeleton";
import { cn } from "@/ui/lib/utils";
import type { IsletResult } from "./query";

const coverClass = "aspect-30/13 w-full";
const ink = "[&_img]:brightness-0 [&_img]:opacity-75 [&_img]:sepia";

export const starseaListPresentation = () => ({
  toolbar: { title: m.nav_starsea(), searchLabel: m.islet_search(), placeholder: m.islet_hint() },
  grid: wideGrid,
  card: (
    <div aria-hidden="true">
      <Skeleton className={coverClass} />
      <Skeleton className="mx-auto mt-2 h-5 w-3/5" />
    </div>
  ),
});

export function IsletCard({ islet }: { islet: IsletResult }) {
  const hasBadge = islet.icon && islet.illustrated;
  return (
    <EntryLink
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      className={cn(cardLink, "@container block min-w-0 rounded-2xl")}
    >
      <div className="relative drop-shadow-[0_2px_3px_#49351e30] motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5">
        <div className="starsea-frame">
          <ResourceImage
            image={islet.image}
            alt=""
            variant={islet.illustrated ? "cover" : "tile"}
            className={cn(
              coverClass,
              hasBadge ? "starsea-window" : "scale-95 starsea-frame",
              !islet.illustrated && "bg-[#34435c]",
            )}
          />
          {hasBadge && (
            <ResourceImage
              image={islet.icon}
              alt=""
              variant="thumbnail"
              className={cn(ink, "absolute! inset-s-[2.5%] top-[4%] w-[8%]")}
            />
          )}
        </div>
        {!islet.exploration && islet.neighbors.length > 0 && (
          <span className="absolute inset-e-[2%] top-[4%]">
            <RelationIconStack items={islet.neighbors} />
          </span>
        )}
      </div>
      <h2
        className={cn(
          cardTitle,
          "mt-1.5 text-center font-heading text-sm/5 font-semibold wrap-anywhere @min-[185px]:text-base/6",
        )}
      >
        {islet.name}
      </h2>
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
            <ResourceImage
              image={islet.icon}
              alt=""
              variant="thumbnail"
              className={cn(
                ink,
                "size-6 shrink-0 dark:[&_img]:brightness-100 dark:[&_img]:sepia-0",
              )}
            />
          )}
          <span className="min-w-0 wrap-anywhere">
            <span className="font-medium">{islet.name}</span>
            {showRegion && (
              <span className="block text-xs text-muted-foreground">
                {islet.regions.map(({ name }) => name).join(m.list_separator())}
              </span>
            )}
          </span>
        </EntryLink>
      ),
    },
    {
      id: "relations",
      header: `${m.islet_specialty_heading()} / ${m.encounter_neighbors()}`,
      width: 290,
      cell: ({ specialties, neighbors }) => (
        <div className="flex flex-wrap gap-2">
          <RelationIconGroup
            items={specialties}
            label={m.islet_specialty_heading()}
            destination={relatedItemLocation}
          />
          <RelationIconGroup
            items={neighbors}
            label={m.encounter_neighbors()}
            destination={({ id }) => ({ to: "/neighbors/$id", params: { id: String(id) } })}
          />
          {!specialties.length && !neighbors.length && "—"}
        </div>
      ),
    },
    {
      id: "creatures",
      header: m.nav_creatures(),
      width: 210,
      cell: ({ creatures }) =>
        creatures.length ? (
          <RelationIconGroup
            items={creatures}
            label={m.nav_creatures()}
            destination={relatedItemLocation}
          />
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

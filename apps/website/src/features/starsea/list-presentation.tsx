import { cardLink, cardTitle } from "@/features/wiki-pages/list-page/card-styles";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { TextCell, type ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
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
import { IsletIcon } from "./islet-icon";
import type { IsletResult } from "./query";
import { MapIcon } from "lucide-react";
import { ListLayoutToggle } from "@/features/wiki-pages/list-page/layout-toggle";
import type { StarseaSearch } from "./search";

type StarseaLayout = NonNullable<StarseaSearch["layout"]>;

export function StarseaLayoutToggle({
  layout,
  onLayoutChange,
}: {
  layout: StarseaLayout;
  onLayoutChange?: (layout: StarseaLayout) => void;
}) {
  return (
    <ListLayoutToggle
      title={m.nav_starsea()}
      layout={layout}
      onLayoutChange={onLayoutChange}
      disabled={!onLayoutChange}
      extra={{ value: "map", label: m.starsea_map(), icon: <MapIcon /> }}
    />
  );
}

const coverClass = "aspect-30/13 w-full";

export const starseaListPresentation = () => ({
  toolbar: { title: m.nav_starsea(), searchLabel: m.islet_search() },
  choice: {
    label: m.search_islet(),
    options: [
      { value: "exploration", label: m.islet_exploration() },
      { value: "encounter", label: m.islet_encounter() },
    ] as const,
  },
  grid: wideGrid,
  card: (
    <div aria-hidden="true">
      <Skeleton className={coverClass} />
      <Skeleton className="mx-auto mt-2 h-5 w-3/5" />
    </div>
  ),
});

export function IsletCard({ islet }: { islet: IsletResult }) {
  const badgeIcon = islet.illustrated && islet.icon;
  return (
    <EntryLink
      to="/islets/$id"
      params={{ id: String(islet.id) }}
      className={cn(cardLink, "@container block min-w-0 rounded-2xl")}
    >
      <div className="relative motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5">
        <div className="starsea-frame">
          <ResourceImage
            image={islet.image}
            alt=""
            variant={islet.illustrated ? "cover" : "tile"}
            className={cn(
              coverClass,
              badgeIcon ? "starsea-window" : "scale-95 starsea-frame",
              !islet.illustrated && "bg-[#34435c]",
            )}
          />
          {badgeIcon && (
            <IsletIcon
              image={badgeIcon}
              onCover
              className="absolute! inset-s-[2.5%] top-[4%] w-[8%]"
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
        <OverflowTooltip>
          <EntryLink
            to="/islets/$id"
            params={{ id: String(islet.id) }}
            className="flex items-center gap-2 rounded-md hover:text-primary focus-visible:outline-2"
          >
            {islet.icon && <IsletIcon image={islet.icon} className="size-6" />}
            <span className="min-w-0">
              <span className="text-sm/4.5 font-medium">
                <OverflowText>{islet.name}</OverflowText>
              </span>
              {showRegion && (
                <span className="text-xs text-muted-foreground">
                  <OverflowText lines={1}>
                    {islet.regions.map(({ name }) => name).join(m.list_separator())}
                  </OverflowText>
                </span>
              )}
            </span>
          </EntryLink>
        </OverflowTooltip>
      ),
    },
    {
      id: "relations",
      header: `${m.islet_specialty_heading()} / ${m.encounter_neighbors()}`,
      width: 290,
      cell: ({ specialties, neighbors }) => (
        <div className="flex flex-wrap gap-2">
          <RelationIconGroup
            size="sm"
            items={specialties}
            label={m.islet_specialty_heading()}
            destination={relatedItemLocation}
          />
          <RelationIconGroup
            size="sm"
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
            size="sm"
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
        <TextCell
          value={requiredDistinctVisits ? m.islet_visits({ count: requiredDistinctVisits }) : null}
        />
      ),
    },
  ];
}

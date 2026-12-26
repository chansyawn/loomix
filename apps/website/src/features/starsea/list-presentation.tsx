import { SeasonMarked } from "@/features/seasons/marks";
import { wideCardPresentation } from "@/features/wiki-pages/list-page/wide-card";
import {
  MissingCell,
  textColumn,
  textListColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { NameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import {
  RelationIconGroup,
  RelationIconLinks,
} from "@/features/entry-relations/relation-icon-group";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { isletTimeName } from "./islet-time";
import { IsletIcon } from "./islet-icon";
import type { IsletResult } from "./query";
import { MapIcon } from "lucide-react";
import { ListLayoutToggle } from "@/features/wiki-pages/list-page/layout-toggle";
import type { StarseaSearch } from "./search";

type StarseaLayout = StarseaSearch["layout"];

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

export const starseaListPresentation = () => ({
  toolbar: {
    title: m.nav_starsea(),
    searchLabel: m.with_detail({ label: m.search(), detail: m.islet_search() }),
    searchPlaceholder: m.islet_search(),
  },
  ...wideCardPresentation,
});

export function isletColumns(showRegion: boolean): ListColumn<IsletResult>[] {
  return [
    {
      id: "name",
      header: m.search_islet(),
      width: "name",
      skeleton: <NameCellSkeleton thumbnailSize="wide" />,
      cell: (islet) => (
        <SeasonMarked layout="table" themeSeasons={islet.themeSeasons}>
          <GameplayRelationItem
            layout="primary"
            name={islet.name}
            media={
              islet.illustrated || !islet.icon ? (
                islet.image
              ) : (
                <IsletIcon image={islet.icon} className="size-6" />
              )
            }
            thumbnailSize="wide"
            note={[
              isletTimeName(islet.lockedHour),
              islet.encounterEnded
                ? `${m.islet_encounter()} · ${m.season_ended()}`
                : (islet.matched?.name ?? (islet.exploration ? undefined : m.islet_encounter())),
            ]
              .filter(Boolean)
              .join(" · ")}
            destination={{ to: "/islets/$id", params: { id: String(islet.id) } }}
          />
        </SeasonMarked>
      ),
    },
    ...(showRegion
      ? [
          textListColumn<IsletResult>("region", m.islet_region(), "relation", (islet) =>
            islet.regions.map(({ name }) => name),
          ),
        ]
      : []),
    {
      id: "relations",
      header: `${m.islet_specialty_heading()} / ${m.encounter_neighbors()}`,
      width: "relation",
      cell: ({ specialties, neighbors }) => (
        <div className="flex flex-wrap gap-2">
          <RelationIconGroup
            size="sm"
            items={specialties}
            label={m.islet_specialty_heading()}
            destination={relatedItemLocation}
          />
          <RelationIconLinks
            layout="inline"
            items={neighbors}
            label={m.encounter_neighbors()}
            destination={({ id }) => ({ to: "/neighbors/$id", params: { id: String(id) } })}
          />
          {!specialties.length && !neighbors.length && <MissingCell />}
        </div>
      ),
    },
    {
      id: "creatures",
      header: m.nav_creatures(),
      width: "relation",
      cell: ({ creatures }) =>
        creatures.length ? (
          <RelationIconGroup
            size="sm"
            items={creatures}
            label={m.nav_creatures()}
            destination={relatedItemLocation}
          />
        ) : (
          <MissingCell />
        ),
    },
    textColumn("condition", m.islet_condition(), "relation", ({ requiredDistinctVisits }) =>
      requiredDistinctVisits ? m.islet_visits({ count: requiredDistinctVisits }) : null,
    ),
  ];
}

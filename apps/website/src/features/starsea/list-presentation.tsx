import {
  CardPhoto,
  WideCard,
  wideCardPresentation,
} from "@/features/wiki-pages/list-page/wide-card";
import {
  MissingCell,
  textColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { NameCellSkeleton } from "@/features/wiki-pages/list-page/card-skeleton";
import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import {
  RelationIconGroup,
  RelationIconStack,
} from "@/features/entry-relations/relation-icon-group";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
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

export const starseaListPresentation = () => ({
  toolbar: { title: m.nav_starsea(), searchLabel: m.islet_search() },
  choice: {
    label: m.search_islet(),
    options: [
      { value: "exploration", label: m.islet_exploration() },
      { value: "encounter", label: m.islet_encounter() },
    ] as const,
  },
  ...wideCardPresentation,
});

function regionNames(islet: IsletResult) {
  return islet.regions.map(({ name }) => name).join(m.list_separator());
}

export function IsletCard({ islet, showRegion }: { islet: IsletResult; showRegion: boolean }) {
  return (
    <WideCard
      destination={{ to: "/islets/$id", params: { id: String(islet.id) } }}
      subtitle={showRegion ? regionNames(islet) : undefined}
      name={
        <span className="flex items-center justify-center gap-1">
          {islet.icon && <IsletIcon image={islet.icon} className="size-4.5" />}
          <span className="min-w-0">{islet.name}</span>
        </span>
      }
    >
      <span className="@container mx-auto block aspect-video h-full max-w-full">
        <CardPhoto
          image={islet.image}
          className={islet.illustrated ? undefined : "bg-[#34435c] p-2 [&_img]:object-contain"}
        >
          {!islet.exploration && islet.neighbors.length > 0 && (
            <span className="absolute inset-e-[2%] top-[4%]">
              <RelationIconStack items={islet.neighbors} />
            </span>
          )}
        </CardPhoto>
      </span>
    </WideCard>
  );
}

export function isletColumns(showRegion: boolean): ListColumn<IsletResult>[] {
  return [
    {
      id: "name",
      header: m.search_islet(),
      width: "name",
      skeleton: <NameCellSkeleton thumbnailSize="wide" />,
      cell: (islet) => (
        <GameplayRelationItem
          variant="table"
          name={islet.name}
          media={
            islet.illustrated || !islet.icon ? (
              islet.image
            ) : (
              <IsletIcon image={islet.icon} className="size-6" />
            )
          }
          thumbnailSize="wide"
          note={showRegion ? regionNames(islet) : undefined}
          destination={{ to: "/islets/$id", params: { id: String(islet.id) } }}
        />
      ),
    },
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
          <RelationIconGroup
            size="sm"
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

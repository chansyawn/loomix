import {
  CardPhoto,
  WideCard,
  wideCardPresentation,
} from "@/features/wiki-pages/list-page/wide-card";
import { TextCell, type ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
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
                  <OverflowText lines={1}>{regionNames(islet)}</OverflowText>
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

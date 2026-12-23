import { useRef } from "react";
import { CompassIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { anchorScrollTop, findPageScroll } from "@/features/site-shell/page-scroll";
import { FilterCount, formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { usePreferenceValue } from "@/lib/use-preference";
import { m } from "@/paraglide/messages.js";
import { OverflowText } from "@/ui/components/overflow-text";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { scrollBehavior } from "@/ui/hooks/use-scroll-edges";
import { cn } from "@/ui/lib/utils";
import { MapDirectory } from "./map-directory";
import { IsletPreview } from "./map-preview";
import { lastStarseaRegion } from "./preferences";
import { mapSelection, type IsletGroup } from "./query";
import { RegionMap } from "./region-map";
import type { StarseaSearch } from "./search";
import type { StarseaList, StarseaRegionSummary } from "./view";

function MapHeading({
  groups,
  region,
  onRegionChange,
}: {
  groups: IsletGroup[];
  region: StarseaRegionSummary;
  onRegionChange: (id: number) => void;
}) {
  const compass = <CompassIcon aria-hidden className="size-4 shrink-0 text-(--sky-mark)" />;
  const items = groups.map(({ region: entry }) => ({ label: entry.name, value: entry.id }));
  return (
    <div className="min-w-0 ps-3 pt-3">
      <h2
        className={cn(
          "flex h-8 items-center gap-1.5 px-2 type-name",
          groups.length > 1 && "@max-2xl/page:hidden",
        )}
      >
        {compass}
        <OverflowText lines={1}>{region.name}</OverflowText>
      </h2>
      {groups.length > 1 && (
        <Select
          items={items}
          value={region.id}
          onValueChange={(value) => {
            if (value !== null) onRegionChange(value);
          }}
        >
          <SelectTrigger aria-label={m.starsea_map()} className="max-w-full @2xl/page:hidden">
            {compass}
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {groups.map(({ region: entry, rows }) => (
                <SelectItem key={entry.id} value={entry.id}>
                  {entry.name}
                  <FilterCount count={rows.length} />
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

export function MapResults({
  data,
  groups,
  search,
  onChange,
}: {
  data: StarseaList;
  groups: IsletGroup[];
  search: StarseaSearch;
  onChange: (patch: Partial<StarseaSearch>, replace?: boolean) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const lastRegion = usePreferenceValue(lastStarseaRegion);
  const selection = mapSelection(groups, search, lastRegion);
  if (!selection) return null;
  const {
    group: { region, rows },
    selected,
  } = selection;
  const { map } = region;
  const single = groups.length === 1 && rows.length === 1;
  const matches =
    search.q || search.scope === "encounter"
      ? new Set(rows.filter((row) => row.exploration).map((row) => row.id))
      : null;

  function locate(regionId: number, islet: number) {
    lastStarseaRegion.set(regionId);
    onChange({ layout: "map", mapRegion: search.region ? undefined : regionId, islet }, true);
  }

  function switchMap(id: number) {
    const target = groups.find((group) => group.region.id === id);
    if (target) locate(id, target.rows[0]!.id);
  }

  function selectFromDirectory(regionId: number, islet: number) {
    locate(regionId, islet);
    const chart = frame.current;
    const page = findPageScroll(chart);
    if (!chart || !page) return;
    const top = anchorScrollTop(page, chart);
    if (page.scrollTop > top) {
      page.scrollTo({ top, behavior: scrollBehavior() });
    }
  }

  return (
    <div className="starsea-workspace">
      <div ref={frame} className="starsea-frame starsea-map-height">
        <MapHeading groups={groups} region={region} onRegionChange={switchMap} />
        {map ? (
          <RegionMap
            key={region.id}
            data={data}
            region={region}
            map={map}
            selectedId={selected.id}
            matches={matches}
            summary={
              search.q
                ? m.map_matches({ count: formatCount(rows.length) })
                : m.islet_count({ count: map.islets.length })
            }
            availableRegions={new Set(groups.map(({ region }) => region.id))}
            onSelect={(id) => locate(region.id, id)}
            onRegionChange={switchMap}
          />
        ) : (
          <div className="col-span-full grid min-h-0 place-items-center px-8 pb-12">
            {region.stationImage ? (
              <ResourceImage
                image={region.stationImage}
                alt={region.name}
                variant="cover"
                className="aspect-video max-h-full w-full max-w-md rounded-xl"
              />
            ) : (
              <span>{m.map_unavailable()}</span>
            )}
          </div>
        )}
      </div>
      <aside
        aria-label={m.search_islet()}
        className={cn(
          "flex min-w-0 flex-col gap-3 self-start card-panel",
          !single && "@2xl/page:max-h-(--map-height)",
        )}
      >
        <IsletPreview islet={selected} single={single} />
        {!single && (
          <MapDirectory
            groups={groups}
            searching={!!search.q}
            regionId={region.id}
            selectedId={selected.id}
            onSelect={selectFromDirectory}
            onRegionChange={switchMap}
          />
        )}
      </aside>
    </div>
  );
}

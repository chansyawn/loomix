import { useRef } from "react";
import { CompassIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { anchorScrollTop, findPageScroll } from "@/features/site-shell/page-scroll";
import { FilterCount, formatCount } from "@/features/wiki-pages/list-page/filter-count";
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
import mapStyles from "./map.module.css";
import styles from "./workspace.module.css";
import { IsletPreview } from "./map-preview";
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
          groups.length > 1 && styles.switchableHeading,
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
          <SelectTrigger
            aria-label={m.starsea_map()}
            className={cn("max-w-full", styles.regionPicker)}
          >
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
  onLocate,
}: {
  data: StarseaList;
  groups: IsletGroup[];
  search: StarseaSearch;
  onLocate: (region: number, islet?: number) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const selection = mapSelection(groups, search);
  if (!selection) return null;
  const {
    group: { region, rows },
    selected,
  } = selection;
  const { map } = region;
  const single = groups.length === 1 && rows.length === 1;
  const matches =
    search.q || search.resource || search.time || search.scope === "encounter"
      ? new Set(rows.filter((row) => row.exploration).map((row) => row.id))
      : null;

  function selectFromDirectory(regionId: number, islet: number) {
    onLocate(regionId, islet);
    const chart = frame.current;
    const page = findPageScroll(chart);
    if (!chart || !page) return;
    const top = anchorScrollTop(page, chart);
    if (page.scrollTop > top) {
      page.scrollTo({ top, behavior: scrollBehavior() });
    }
  }

  return (
    <div className={styles.workspace}>
      <div
        ref={frame}
        className={cn(
          "journal-stitch relative isolate overflow-hidden",
          styles.canvas,
          mapStyles.frame,
          mapStyles.sky,
        )}
      >
        <MapHeading groups={groups} region={region} onRegionChange={onLocate} />
        {map ? (
          <RegionMap
            key={region.id}
            data={data}
            region={region}
            map={map}
            selectedId={selected.id}
            matches={matches}
            summary={
              matches
                ? m.map_matches({ count: formatCount(rows.length) })
                : m.islet_count({ count: map.islets.length })
            }
            availableRegions={new Set(groups.map(({ region }) => region.id))}
            onSelect={(id) => onLocate(region.id, id)}
            onRegionChange={onLocate}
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
        className={cn("flex min-w-0 flex-col gap-3 self-start card-panel", !single && styles.panel)}
      >
        <IsletPreview islet={selected} single={single} />
        {!single && (
          <MapDirectory
            groups={groups}
            searching={!!search.q}
            regionId={region.id}
            selectedId={selected.id}
            onSelect={selectFromDirectory}
            onRegionChange={onLocate}
          />
        )}
      </aside>
    </div>
  );
}

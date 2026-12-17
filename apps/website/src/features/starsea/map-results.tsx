import { ArrowUpRightIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { CardGrid } from "@/features/wiki-pages/list-page/virtual-grid";
import { useLocalPreference } from "@/lib/local-preference";
import { m } from "@/paraglide/messages.js";
import { IsletCard } from "./list-presentation";
import { mapLabels } from "./preferences";
import type { IsletResult } from "./query";
import { RegionMap } from "./region-map";
import type { StarseaList, StarseaRegionSummary } from "./view";

function RegionThumbnails({
  regions,
  counts,
  onRegionChange,
}: {
  regions: StarseaRegionSummary[];
  counts: Map<string, number>;
  onRegionChange: (id: number) => void;
}) {
  return (
    <div className="grid gap-3 @md/page:grid-cols-2 @3xl/page:grid-cols-3">
      {regions.map(({ id, name, map, stationImage }) => {
        const count = counts.get(String(id));
        if (!count) return null;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onRegionChange(id)}
            className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl bg-card text-start ring-1 ring-border hover:ring-primary"
          >
            <ResourceImage
              image={map?.background ?? stationImage}
              alt=""
              variant="illustration"
              className="aspect-3/2 w-full bg-radial from-[#265776] to-[#0a1935] p-3 motion-safe:[&_img]:transition-transform motion-safe:group-hover:[&_img]:scale-105"
            />
            <span className="flex w-full items-center gap-2 px-4 pt-3 font-heading font-semibold wrap-anywhere">
              {name}
              <ArrowUpRightIcon className="ms-auto size-4 shrink-0" aria-hidden />
            </span>
            <span className="px-4 pt-1 pb-3 text-xs text-muted-foreground">
              {m.list_total({ count: formatCount(count) })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function UnplacedIslets({ rows, encounter }: { rows: IsletResult[]; encounter: boolean }) {
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">
          {encounter ? m.islet_encounter() : m.islet_exploration()} · {formatCount(rows.length)}
        </h2>
        {encounter && (
          <span className="text-xs text-muted-foreground">{m.map_no_fixed_position()}</span>
        )}
      </div>
      <CardGrid
        rows={rows}
        layout={wideGrid}
        getKey={(islet) => islet.id}
        renderCard={(islet) => <IsletCard islet={islet} />}
      />
    </section>
  );
}

export function MapResults({
  data,
  region,
  rows,
  counts,
  onRegionChange,
  fullscreen,
  onFullscreenChange,
}: {
  data: StarseaList;
  region?: StarseaRegionSummary;
  rows: IsletResult[];
  counts: Map<string, number>;
  onRegionChange: (id: number) => void;
  fullscreen: boolean;
  onFullscreenChange: (open: boolean) => void;
}) {
  const labels = useLocalPreference(mapLabels);
  const exploration = rows.filter((row) => row.exploration);
  if (!exploration.length) return <UnplacedIslets rows={rows} encounter />;
  if (!region)
    return (
      <RegionThumbnails regions={data.regions} counts={counts} onRegionChange={onRegionChange} />
    );
  const encounters = rows.filter((row) => !row.exploration);
  const { map } = region;
  return (
    <>
      {map ? (
        <RegionMap
          data={data}
          map={map}
          title={region.name}
          matches={
            exploration.length === map.islets.length
              ? null
              : new Set(exploration.map(({ id }) => id))
          }
          labels={labels}
          onLabelsChange={mapLabels.set}
          fullscreen={fullscreen}
          onFullscreenChange={onFullscreenChange}
          onRegionChange={onRegionChange}
        />
      ) : (
        <UnplacedIslets rows={exploration} encounter={false} />
      )}
      {encounters.length > 0 && <UnplacedIslets rows={encounters} encounter />}
    </>
  );
}

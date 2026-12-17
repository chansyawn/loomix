import { ResourceImage } from "@/features/resources/resource-image";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { CardGrid } from "@/features/wiki-pages/list-page/virtual-grid";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { IsletCard } from "./list-presentation";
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
  const rows = regions.flatMap((region) => {
    const count = counts.get(String(region.id));
    return count ? [{ ...region, count }] : [];
  });
  return (
    <CardGrid
      rows={rows}
      layout={wideGrid}
      getKey={(region) => region.id}
      renderCard={({ id, name, map, stationImage, count }) => (
        <button
          type="button"
          onClick={() => onRegionChange(id)}
          className="group flex size-full cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="@container flex w-full flex-col starsea-region motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5">
            <ResourceImage
              image={stationImage ?? map?.background ?? null}
              alt=""
              variant={stationImage ? "cover" : "thumbnail"}
              className={cn(
                "aspect-[2.1] w-full starsea-frame",
                stationImage && "[&_img]:scale-102 [&_img]:object-bottom",
              )}
            />
            <span className="flex grow items-center justify-center px-2 py-[2.5%] text-center font-heading text-sm/tight font-bold wrap-anywhere @min-[190px]:text-base/tight">
              {name}
              <span className="sr-only">{m.list_total({ count: formatCount(count) })}</span>
            </span>
          </span>
        </button>
      )}
    />
  );
}

function UnplacedIslets({ rows, encounter }: { rows: IsletResult[]; encounter: boolean }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">
        {encounter ? m.islet_encounter() : m.islet_exploration()} · {formatCount(rows.length)}
      </h2>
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
}: {
  data: StarseaList;
  region?: StarseaRegionSummary;
  rows: IsletResult[];
  counts: Map<string, number>;
  onRegionChange: (id: number) => void;
}) {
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
          key={region.id}
          data={data}
          map={map}
          region={region}
          matches={
            exploration.length === map.islets.length
              ? null
              : new Set(exploration.map(({ id }) => id))
          }
          onRegionChange={onRegionChange}
        />
      ) : (
        <UnplacedIslets rows={exploration} encounter={false} />
      )}
      {encounters.length > 0 && <UnplacedIslets rows={encounters} encounter />}
    </>
  );
}

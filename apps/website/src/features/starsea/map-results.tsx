import { CardPhoto, WideCard } from "@/features/wiki-pages/list-page/wide-card";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { CardGrid } from "@/features/wiki-pages/list-page/virtual-grid";
import { m } from "@/paraglide/messages.js";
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
        <WideCard
          onClick={() => onRegionChange(id)}
          name={name}
          subtitle={m.list_total({ count: formatCount(count) })}
        >
          <CardPhoto
            image={stationImage ?? map?.background ?? null}
            className={stationImage ? "[&_img]:object-bottom" : "[&_img]:object-contain"}
          />
        </WideCard>
      )}
    />
  );
}

function UnplacedIslets({
  rows,
  encounter,
  showRegion = false,
}: {
  rows: IsletResult[];
  encounter: boolean;
  showRegion?: boolean;
}) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">
        {encounter ? m.islet_encounter() : m.islet_exploration()} · {formatCount(rows.length)}
      </h2>
      <CardGrid
        rows={rows}
        layout={wideGrid}
        getKey={(islet) => islet.id}
        renderCard={(islet) => <IsletCard islet={islet} showRegion={showRegion} />}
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
  if (!exploration.length) return <UnplacedIslets rows={rows} encounter showRegion={!region} />;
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

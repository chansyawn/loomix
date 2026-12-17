import { OrbitIcon } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import type { StarseaList } from "./view";

export function RegionOverview({
  data,
  region,
  children,
}: {
  data: StarseaList;
  region?: StarseaList["regions"][number];
  children?: ReactNode;
}) {
  const islets = data.islets.filter(
    (islet) => !region || islet.regions.some(({ id }) => id === region.id),
  );
  const exploration = islets.filter((islet) =>
    region ? islet.explorationRegions.includes(region.id) : islet.explorationRegions.length > 0,
  ).length;
  const specialties = new Set(islets.flatMap((islet) => islet.specialties.map(({ id }) => id)));
  const creatures = new Set(islets.flatMap((islet) => islet.creatures.map(({ id }) => id)));
  return (
    <section className="shrink-0 rounded-2xl bg-linear-to-br from-[#243d54] to-[#286663] px-4 py-3 text-[#fff8e8]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-heading font-semibold wrap-anywhere">
            <OrbitIcon className="size-5 shrink-0" aria-hidden />
            {region
              ? m.galaxy_name({ name: region.galaxyName })
              : `${m.islet_region()} ${formatCount(data.regions.length)}`}
          </h2>
          <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-white/90 tabular-nums">
            <span>
              {m.islet_exploration()} {formatCount(exploration)}
            </span>
            <span>
              {m.islet_encounter()} {formatCount(islets.length - exploration)}
            </span>
            <span>
              {m.islet_specialty_heading()} {formatCount(specialties.size)}
            </span>
            <span>
              {m.nav_creatures()} {formatCount(creatures.size)}
            </span>
          </p>
        </div>
        {region?.unlockTip && (
          <p className="max-w-full text-sm wrap-anywhere">{region.unlockTip}</p>
        )}
      </div>
      {children}
    </section>
  );
}

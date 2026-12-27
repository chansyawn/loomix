import { m } from "@/paraglide/messages.js";
import { ReferenceBadge } from "@/features/wiki-pages/reference-badge";
import { EntryLink } from "@/features/entry-relations/links";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { timeName } from "./islet-time";
import { spawnTime } from "./spawns";
import type { RegionalResult } from "./query";
import type { StarseaSearch } from "./search";

export function RegionalIsletsLink({
  region,
  category,
  categoryIsletCount,
  time,
  search,
}: {
  region: number;
  category: { id: number; name: string };
  categoryIsletCount: number;
  time: StarseaSearch["time"];
  search?: StarseaSearch;
}) {
  if (!categoryIsletCount) return null;
  return (
    <EntryLink
      to="/starsea"
      search={{
        region,
        resource: category.id,
        time,
        layout: search?.layout,
        sort: search?.sort,
        scope: search?.scope,
        themeSeasons: search?.themeSeasons,
      }}
      className="inline-flex min-h-8 max-w-full items-center inline-link type-body wrap-anywhere"
    >
      {m.starsea_find_islets({ category: category.name, count: formatCount(categoryIsletCount) })}
    </EntryLink>
  );
}

export function RegionalResults({
  results,
  search,
}: {
  results: RegionalResult[];
  search: StarseaSearch;
}) {
  return (
    <section className="mt-4 grid min-w-0 gap-2" aria-label={m.starsea_regional_spawns()}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="type-section">
          <span className="journal-marker">{m.starsea_regional_spawns()}</span>
        </h2>
        <ReferenceBadge
          subject={m.starsea_regional_spawns()}
          description={m.starsea_region_hint()}
        />
      </div>
      <ul className="grid min-w-0 gap-x-6 gap-y-2 @5xl/page:grid-cols-2">
        {results.map(({ item, region, categoryIsletCount, time }) => (
          <li
            key={`${region.id}:${item.id}`}
            className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-dashed py-2"
          >
            <GameplayRelationItem
              layout="primary"
              itemId={item.id}
              name={item.name}
              media={item.image}
              lines="all"
              note={[region.name, item.category.name, timeName(spawnTime(item.variant))].join(
                " · ",
              )}
              destination={relatedItemLocation(item)}
            />
            <RegionalIsletsLink
              region={region.id}
              category={item.category}
              categoryIsletCount={categoryIsletCount}
              time={time}
              search={search}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

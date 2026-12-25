import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { listFilterChips } from "@/features/omnidex/filters/filter-chips";
import { seasonFilter } from "@/features/seasons/filter";
import { type filterIslets, groupIslets } from "./query";
import { isletScopes, StarseaFilters } from "./filters";
import { starseaSearchDefaults, type StarseaSearch } from "./search";
import type { StarseaList } from "./view";
import { IsletCard } from "./islet-card";
import { isletColumns, StarseaLayoutToggle, starseaListPresentation } from "./list-presentation";
import { MapResults } from "./map-results";

export function StarseaListPage({
  data,
  result,
  search,
  onChange,
  onLocate,
}: {
  data: StarseaList;
  result: ReturnType<typeof filterIslets>;
  search: StarseaSearch;
  onChange: (patch: Partial<StarseaSearch>, replace?: boolean) => void;
  onLocate: (region: number, islet?: number) => void;
}) {
  const { rows, counts, scopes, seasonCounts } = result;
  const group = seasonFilter(data.regions);
  const seasons = {
    ...group,
    options: group.options.map((option) => ({
      ...option,
      count: seasonCounts.get(option.value) ?? 0,
    })),
  };
  const { toolbar, grid } = starseaListPresentation();
  const { layout } = search;
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => starseaSearchDefaults,
    nameSort.options(),
    onChange,
  );
  const region = data.regions.find(({ id }) => id === search.region);
  const scope = isletScopes().find(({ value }) => value === search.scope);
  const chips = listFilterChips([seasons], search, (_key, themeSeasons) =>
    onChange({ themeSeasons }),
  );
  if (region)
    chips.push({ key: "region", label: region.name, remove: () => onChange({ region: null }) });
  if (scope)
    chips.push({ key: "scope", label: scope.label, remove: () => onChange({ scope: "" }) });
  const empty = (
    <ListEmpty title={m.search_islet()} onClear={data.islets.length ? clear : undefined} />
  );
  return (
    <ListPage layout={layout === "map" ? "grid" : layout} title={toolbar.title}>
      <ListToolbar
        summary={{ total: rows.length, chips, onClear: clearFilters }}
        {...toolbar}
        layoutToggle={
          <StarseaLayoutToggle layout={layout} onLayoutChange={(layout) => onChange({ layout })} />
        }
        query={search.q}
        sort={layout === "map" ? undefined : sort}
        onQueryChange={(q, replace) => onChange({ q }, replace)}
        filters={
          <StarseaFilters
            search={search}
            regions={data.regions}
            counts={counts}
            scopes={scopes}
            seasons={seasons}
            onChange={onChange}
          />
        }
      />
      {layout === "map" ? (
        rows.length ? (
          <MapResults
            data={data}
            groups={groupIslets(data.regions, rows)}
            search={search}
            onLocate={onLocate}
          />
        ) : (
          empty
        )
      ) : (
        <ListResults
          layout={layout}
          grid={grid}
          empty={empty}
          resultKey={JSON.stringify(search)}
          sorting={sorting}
          rows={rows}
          columns={isletColumns(!region)}
          getRowId={(row) => String(row.id)}
          renderCard={(row) => <IsletCard islet={row} showRegion={!region} />}
          label={m.islet_table()}
        />
      )}
    </ListPage>
  );
}

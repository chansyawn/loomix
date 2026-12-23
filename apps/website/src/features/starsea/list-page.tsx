import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { useLayoutControls } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterIslets, groupIslets } from "./query";
import { isletScopes, StarseaFilters } from "./filters";
import { starseaSearchDefaults, type StarseaSearch } from "./search";
import type { StarseaList } from "./view";
import {
  isletColumns,
  IsletCard,
  StarseaLayoutToggle,
  starseaListPresentation,
} from "./list-presentation";
import { MapResults } from "./map-results";
import { lastStarseaRegion, starseaLayout } from "./preferences";

export function StarseaListPage({
  data,
  search,
  onChange,
}: {
  data: StarseaList;
  search: StarseaSearch;
  onChange: (patch: Partial<StarseaSearch>, replace?: boolean) => void;
}) {
  const { rows, counts, scopes } = filterIslets(data.islets, search);
  const { toolbar, grid } = starseaListPresentation();
  const { layout, onLayoutChange } = useLayoutControls(starseaLayout, search.layout, onChange);
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => starseaSearchDefaults,
    nameSort.options(),
    onChange,
  );
  const region = data.regions.find(({ id }) => id === search.region);
  const scope = isletScopes().find(({ value }) => value === search.scope);
  const chips = [];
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
        layoutToggle={<StarseaLayoutToggle layout={layout} onLayoutChange={onLayoutChange} />}
        query={search.q}
        sort={layout === "map" ? undefined : sort}
        onQueryChange={(q, replace) => onChange({ q }, replace)}
        filters={
          <StarseaFilters
            search={search}
            regions={data.regions}
            counts={counts}
            scopes={scopes}
            onChange={(patch) => {
              if (patch.region && layout === "map") lastStarseaRegion.set(patch.region);
              onChange(patch);
            }}
          />
        }
      />
      {layout === "map" ? (
        rows.length ? (
          <MapResults
            data={data}
            groups={groupIslets(data.regions, rows)}
            search={search}
            onChange={onChange}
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

import { layouts } from "@/features/wiki-pages/list-page/layout";
import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { choiceFilterChips, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { useLayoutControls } from "@/features/wiki-pages/list-page/use-list-layout";
import type { NeighborsData } from "./data";
import { neighborColumns, neighborsListPresentation } from "./list-presentation";
import { NeighborCard } from "./neighbor-card";
import { queryNeighbors } from "./query";
import { neighborsSearchDefaults, neighborsSearchSchema, type NeighborsSearch } from "./search";

type SearchUpdate = NeighborsSearch | ((previous: NeighborsSearch) => NeighborsSearch);
export function NeighborsPage({
  data,
  birthdays,
  search,
  onSearchChange,
}: {
  data: NeighborsData;
  birthdays: Partial<Record<number, string>>;
  search: NeighborsSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const { rows: results, counts } = queryNeighbors(data, search);
  const update = (patch: Partial<NeighborsSearch>, replace = false) =>
    void onSearchChange((previous) => ({ ...previous, ...patch }), replace);
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => neighborsSearchDefaults,
    nameSort.options(),
    update,
  );
  const layoutState = useLayoutControls(layouts.neighbors, search.layout, update);
  const { toolbar, grid, choice } = neighborsListPresentation();
  const options = data.galaxies;
  const selected = options.find((option) => option.value === search.galaxy);
  const chips = choiceFilterChips({
    label: selected?.label ?? "",
    clear: () => update({ galaxy: "" }),
  });
  return (
    <ListPage layout={layoutState.layout} title={toolbar.title}>
      <ListToolbar
        summary={{ total: results.length, chips, onClear: clearFilters }}
        {...toolbar}
        {...layoutState}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => update({ q }, replace)}
        filters={
          <ListChoiceFilter
            {...choice}
            options={options}
            counts={counts}
            value={selected?.value ?? ""}
            onChange={(value) =>
              update({ galaxy: neighborsSearchSchema.shape.galaxy.parse(value) })
            }
          />
        }
      />
      <ListResults
        layout={layoutState.layout}
        resultKey={JSON.stringify(search)}
        sorting={sorting}
        rows={results}
        columns={neighborColumns(birthdays)}
        getRowId={(neighbor) => String(neighbor.id)}
        label={m.neighbor_table()}
        grid={grid}
        renderCard={(neighbor) => (
          <NeighborCard neighbor={neighbor} birthday={birthdays[neighbor.id]} />
        )}
        empty={
          <ListEmpty
            title={m.nav_neighbors()}
            onClear={data.neighbors.length ? clear : undefined}
          />
        }
      />
    </ListPage>
  );
}

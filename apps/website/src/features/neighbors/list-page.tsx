import { nameSort, listControls } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { choiceFilterChips, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import type { NeighborsData } from "./data";
import { neighborColumns, neighborsListPresentation } from "./list-presentation";
import { NeighborCard } from "./neighbor-card";
import { queryNeighbors } from "./query";
import { neighborsSearchDefaults, type NeighborsSearch } from "./search";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
export function NeighborsPage({
  data,
  birthdays,
  search: input,
  onSearchChange,
}: {
  data: NeighborsData;
  birthdays: Partial<Record<number, string>>;
  search: NeighborsSearch;
  onSearchChange: ListSearchChange<NeighborsSearch>;
}) {
  const { rows: results, counts, galaxy } = queryNeighbors(data, input);
  const search = { ...input, galaxy: galaxy ? input.galaxy : null };
  const update = (patch: Partial<NeighborsSearch>, replace = false) =>
    void onSearchChange({ ...search, ...patch }, replace);
  const { sort, sorting, clear, clearFilters } = listControls(
    search,
    () => neighborsSearchDefaults,
    nameSort.options(),
    update,
  );
  const { toolbar, grid, choice } = neighborsListPresentation();
  const chips = choiceFilterChips({
    label: galaxy?.label,
    clear: () => update({ galaxy: null }),
  });
  return (
    <ListPage layout={search.layout} title={toolbar.title}>
      <ListToolbar
        summary={{ total: results.length, chips, onClear: clearFilters }}
        {...toolbar}
        layout={search.layout}
        onLayoutChange={(layout) => update({ layout })}
        query={search.q}
        sort={sort}
        onQueryChange={(q, replace) => update({ q }, replace)}
        filters={
          <ListChoiceFilter
            {...choice}
            options={data.galaxies}
            counts={counts}
            value={galaxy?.value ?? ""}
            onChange={(value) => update({ galaxy: value ? Number(value) : null })}
          />
        }
      />
      <ListResults
        layout={search.layout}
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

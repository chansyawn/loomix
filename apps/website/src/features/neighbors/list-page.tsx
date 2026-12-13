import { recordTableSorting } from "../omnidex/sort";
import { m } from "@/paraglide/messages.js";
import { choiceFilterChips, ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { NeighborsData } from "./data";
import { neighborColumns, neighborsListPresentation } from "./list-presentation";
import { NeighborCard } from "./neighbor-card";
import { queryNeighbors } from "./query";
import { neighborSort, neighborsSearchSchema, type NeighborsSearch } from "./search";

type SearchUpdate = NeighborsSearch | ((previous: NeighborsSearch) => NeighborsSearch);
export function NeighborsPage({
  data,
  search,
  onSearchChange,
}: {
  data: NeighborsData;
  search: NeighborsSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const { rows: results, counts } = queryNeighbors(data, search);
  const update = (patch: Partial<NeighborsSearch>, replace = false) =>
    void onSearchChange((previous) => ({ ...previous, ...patch }), replace);
  const optionsForSort = neighborSort.options();
  const clear = () => update({ q: "", galaxy: "" });
  const layoutState = useListLayout(search.layout, (layout) => update({ layout }));
  const { toolbar, grid, choice } = neighborsListPresentation();
  const options = data.galaxies;
  const selected = options.find((option) => option.value === search.galaxy);
  const chips = choiceFilterChips(
    { value: search.q, clear: () => update({ q: "" }) },
    { label: selected?.label ?? "", clear: () => update({ galaxy: "" }) },
  );
  return (
    <ListPage layout={layoutState.layout} title={toolbar.title}>
      <ListToolbar
        {...toolbar}
        {...layoutState}
        query={search.q}
        sort={{ value: search.sort, options: optionsForSort, onChange: (sort) => update({ sort }) }}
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
      <ListResultsSummary
        total={results.length}
        unit={m.label_unit_neighbors()}
        chips={chips}
        onClear={clear}
      />
      <ListResults
        layout={layoutState.layout}
        resultKey={JSON.stringify([search.galaxy, search.q, search.sort])}
        rows={results}
        sorting={recordTableSorting(search.sort, optionsForSort, (sort) => update({ sort }))}
        columns={neighborColumns()}
        getRowId={(neighbor) => String(neighbor.id)}
        label={m.neighbor_table()}
        grid={grid}
        renderCard={(neighbor) => <NeighborCard neighbor={neighbor} />}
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

import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "../filter-chips";
import { FilterPanel } from "../filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listSortOptions, recordTableSorting } from "../sort";
import { commonListColumns } from "@/features/wiki-pages/list-page/table-columns";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { PlantsData } from "./data";
import { PlantsCard, PlantSeriesCard } from "./plants-card";
import { ItemDisplayCard } from "../item-display-card";
import { filterGroups, queryPlants } from "./query";
import { emptyQuery, seedSortOptions, sortOptions, updateViewQuery } from "./search";
import type { PlantsSearch, View, ViewQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { plantsTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";

type SearchUpdate = PlantsSearch | ((previous: PlantsSearch) => PlantsSearch);

export function PlantsPage({
  data,
  search,
  onSearchChange,
}: {
  data: PlantsData;
  search: PlantsSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const columns = commonListColumns(
    search.view === "harvestablePlants" ? data.stocks : data[search.view],
    plantsTableColumns(search.view),
  );
  const options = listSortOptions<ViewQuery["sort"]>(
    search.view === "seeds" ? seedSortOptions : sortOptions,
    columns,
  );
  const selected = search[search.view];
  const query = {
    ...selected,
    sort: options[selected.sort] ? selected.sort : ("original" as const),
  };
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const presentation = listPresentation(search.view);
  const viewLabel = tabs.find((tab) => tab.value === search.view)!.label;
  const result = queryPlants(data, search.view, query);
  const groups = filterGroups(data, search.view);
  const count = (view: View) => data[view === "harvestablePlants" ? "stocks" : view].length;
  const resultKey = JSON.stringify([search.view, layout, query]);
  const update = (patch: Partial<ViewQuery>, replace = false) =>
    void onSearchChange((previous) => updateViewQuery(previous, patch), replace);
  const clear = () =>
    void onSearchChange((previous) =>
      previous.view === "seeds"
        ? { ...previous, seeds: { ...emptyQuery(), sort: "original" } }
        : { ...previous, [previous.view]: emptyQuery() },
    );
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }), {
    value: query.q,
    clear: () => update({ q: "" }),
  });
  return (
    <ListPage
      title={title}
      tabs={tabs.map((tab) => ({ ...tab, count: count(tab.value) }))}
      view={search.view}
      onViewChange={(view) => void onSearchChange((previous) => ({ ...previous, view }))}
    >
      <ListToolbar
        title={title}
        searchLabel={presentation.searchLabel}
        placeholder={presentation.placeholder}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={{
          value: query.sort,
          options,
          onChange: (sort) => update({ sort }),
        }}
        {...layoutState}
        filters={
          <FilterPanel
            title={`筛选${viewLabel}`}
            groups={groups}
            query={query}
            total={result.total}
            onFilter={(key, values) => update({ [key]: values })}
            onClear={clear}
          />
        }
      />
      <ListResultsSummary
        total={result.total}
        unit={presentation.unit}
        chips={chips}
        onClear={clear}
      />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={result.rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={`${viewLabel}表格`}
        sorting={recordTableSorting(query.sort, (sort) => update({ sort }), options)}
        grid={presentation.grid}
        virtualCardSize={presentation.virtualCardSize}
        renderCard={(row) => {
          if ("growth" in row) return <ItemDisplayCard item={row} />;
          if ("stockCategory" in row || "category" in row) return <PlantsCard item={row} />;
          return <PlantSeriesCard series={row} />;
        }}
        empty={<ListEmpty title={viewLabel} onClear={count(search.view) ? clear : undefined} />}
      />
    </ListPage>
  );
}

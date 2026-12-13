import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "@/features/omnidex/filter-chips";
import { FilterPanel } from "@/features/omnidex/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/omnidex/sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { PlantsTab } from "./data";
import { PlantsCard, PlantSeriesCard } from "./plants-card";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { queryPlants } from "./query";
import { emptyQuery, sortOptions, updateViewQuery } from "./search";
import type { PlantsSearch, ViewQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { plantsTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";

type SearchUpdate = PlantsSearch | ((previous: PlantsSearch) => PlantsSearch);

export function PlantsPage({
  data,
  search,
  onSearchChange,
}: {
  data: PlantsTab;
  search: PlantsSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const { view, viewCounts } = data;
  const query = search[view];
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const presentation = listPresentation(view);
  const viewLabel = tabs().find((tab) => tab.value === view)!.label;
  const result = queryPlants(data, query);
  const { groups } = result;
  const resultKey = JSON.stringify([view, layout, query]);
  const update = (patch: Partial<ViewQuery>, replace = false) =>
    void onSearchChange((previous) => updateViewQuery(previous, patch), replace);
  const { sort, sorting, clear, clearFilters } = listControls(
    query,
    emptyQuery,
    sortOptions(search.view),
    update,
  );
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }), {
    value: query.q,
    clear: () => update({ q: "" }),
  });
  const columns = plantsTableColumns(view, data);
  return (
    <ListPage
      layout={layout}
      title={title()}
      tabs={tabs().map((tab) => ({ ...tab, count: viewCounts[tab.value] }))}
      view={view}
      onViewChange={(view) => void onSearchChange((previous) => ({ ...previous, view }))}
    >
      <ListToolbar
        title={title()}
        searchLabel={presentation.searchLabel}
        placeholder={presentation.placeholder}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={sort}
        {...layoutState}
        filters={
          <FilterPanel
            title={m.filter_title({ title: viewLabel })}
            groups={groups}
            query={query}
            total={result.total}
            onFilter={(key, values) => update({ [key]: values })}
            onClear={clearFilters}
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
        label={m.table_title({ title: viewLabel })}
        sorting={sorting}
        grid={presentation.grid}
        virtualCardSize={presentation.virtualCardSize}
        renderCard={(row) => {
          if ("productIds" in row)
            return (
              <ItemDisplayCard
                item={row}
                subtitle={
                  row.harvestCount !== null
                    ? m.harvest_times({ count: row.harvestCount })
                    : data.view === "seeds"
                      ? data.products.find((product) => row.productIds.includes(product.id))?.name
                      : null
                }
              />
            );
          if ("stockCategory" in row || "classificationTags" in row)
            return <PlantsCard item={row} showHarvest={query.sort.startsWith("harvestCount-")} />;
          return <PlantSeriesCard series={row} />;
        }}
        empty={<ListEmpty title={viewLabel} onClear={viewCounts[view] ? clear : undefined} />}
      />
    </ListPage>
  );
}

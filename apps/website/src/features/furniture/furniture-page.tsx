import { cardSubtitle } from "../omnidex/display-values";
import { formatFurnitureSize } from "./size";
import type { FurnitureItem } from "./model";
import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "@/features/omnidex/filter-chips";
import { FilterPanel } from "@/features/omnidex/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/omnidex/sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { FurnitureList } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { FurnitureSetCard } from "./furniture-card";
import { queryFurniture } from "./query";
import { emptyQuery, sortOptions, updateViewQuery } from "./search";
import type { FurnitureSearch, ViewQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { furnitureTableColumns } from "./furniture-table-columns";
import { title, tabs, listPresentation } from "./list-presentation";

type SearchUpdate = FurnitureSearch | ((previous: FurnitureSearch) => FurnitureSearch);

export function FurniturePage({
  data,
  search,
  onSearchChange,
}: {
  data: FurnitureList;
  search: FurnitureSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const query = search[search.view];
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const presentation = listPresentation(search.view);
  const result = queryFurniture(data, search.view, query);
  const { groups } = result;
  const resultKey = JSON.stringify([search.view, layout, query]);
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
  const columns = furnitureTableColumns(search.view, data.sets);
  return (
    <ListPage
      layout={layout}
      title={title()}
      tabs={tabs().map((tab) => ({ ...tab, count: data[tab.value].length }))}
      view={search.view}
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
            title={m.filter_title({ title: title() })}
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
        label={m.table_title({ title: title() })}
        sorting={sorting}
        grid={presentation.grid}
        virtualCardSize={presentation.virtualCardSize}
        renderCard={(row) =>
          "furnitureType" in row ? (
            <ItemDisplayCard
              item={row}
              subtitle={furnitureSubtitle(row, query.sort.startsWith("size-"))}
            />
          ) : (
            <FurnitureSetCard set={row} />
          )
        }
        empty={
          <ListEmpty
            title={search.view === "items" ? title() : m.furniture_sets()}
            onClear={data[search.view].length ? clear : undefined}
          />
        }
      />
    </ListPage>
  );
}
function furnitureSubtitle(row: Pick<FurnitureItem, "size" | "furnitureType">, sizeFirst: boolean) {
  const size = row.size && formatFurnitureSize(row.size);
  const type = row.furnitureType?.label;
  return sizeFirst ? cardSubtitle(size, type) : cardSubtitle(type, size);
}

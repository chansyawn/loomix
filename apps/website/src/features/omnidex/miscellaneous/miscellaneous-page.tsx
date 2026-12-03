import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "../filter-chips";
import { FilterPanel } from "../filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listSortSelection, recordTableSorting } from "../sort";
import { commonListColumns } from "@/features/wiki-pages/list-page/table-columns";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { loadMiscellaneous } from "./data";
import { ItemDisplayCard } from "../item-display-card";
import { filterGroups, queryMiscellaneous } from "./query";
import { emptyQuery, sortOptions } from "./search";
import type { MiscellaneousSearch, MiscellaneousQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { miscellaneousTableColumns } from "./table-columns";
import { title, listPresentation, miscellaneousTabs } from "./list-presentation";

type SearchUpdate = MiscellaneousSearch | ((previous: MiscellaneousSearch) => MiscellaneousSearch);

export function MiscellaneousPage({
  data,
  search,
  onSearchChange,
}: {
  data: Awaited<ReturnType<typeof loadMiscellaneous>>;
  search: MiscellaneousSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const { tab } = search;
  const items = data[tab];
  const columns = commonListColumns(items, miscellaneousTableColumns());
  const sort = listSortSelection(search[tab].sort, sortOptions, columns);
  const query = { ...search[tab], sort: sort.value };
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  const { layout } = layoutState;
  const presentation = listPresentation(tab);
  const result = queryMiscellaneous(items, query);
  const groups = filterGroups(items);
  const resultKey = JSON.stringify([tab, layout, query]);
  const update = (patch: Partial<MiscellaneousQuery>, replace = false) =>
    void onSearchChange(
      (previous) => ({ ...previous, [tab]: { ...previous[tab], ...patch } }),
      replace,
    );
  const clear = () => void onSearchChange((previous) => ({ ...previous, [tab]: emptyQuery() }));
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }), {
    value: query.q,
    clear: () => update({ q: "" }),
  });
  return (
    <ListPage
      title={title}
      tabs={miscellaneousTabs({ items: data.items.length, utilities: data.utilities.length })}
      view={tab}
      onViewChange={(next) => void onSearchChange((previous) => ({ ...previous, tab: next }))}
    >
      <ListToolbar
        title={title}
        searchLabel={presentation.searchLabel}
        placeholder={presentation.placeholder}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={{ ...sort, onChange: (sort) => update({ sort }) }}
        {...layoutState}
        filters={
          <FilterPanel
            title={`筛选${presentation.label}`}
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
        label={`${presentation.label}表格`}
        sorting={recordTableSorting(query.sort, (value) => update({ sort: value }), sort.options)}
        grid={presentation.grid}
        renderCard={(row) => (
          <ItemDisplayCard item={row} imageSize={tab === "utilities" ? "compact" : "default"} />
        )}
        empty={<ListEmpty title={presentation.label} onClear={items.length ? clear : undefined} />}
      />
    </ListPage>
  );
}

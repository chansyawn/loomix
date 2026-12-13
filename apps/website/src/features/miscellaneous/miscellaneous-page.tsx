import { m } from "@/paraglide/messages.js";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "@/features/omnidex/filter-chips";
import { FilterPanel } from "@/features/omnidex/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/wiki-pages/list-page/sort";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { loadMiscellaneous } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { queryMiscellaneous } from "./query";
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
  const { view: tab } = search;
  const items = data[tab];
  const query = search;
  const layoutState = useListLayout();
  const { layout } = layoutState;
  const presentation = listPresentation(tab);
  const result = queryMiscellaneous(items, query);
  const { groups } = result;
  const resultKey = JSON.stringify([tab, layout, query]);
  const update = (patch: Partial<MiscellaneousQuery>, replace = false) =>
    void onSearchChange((previous) => ({ ...previous, ...patch }), replace);
  const { sort, sorting, clear, clearFilters } = listControls(
    query,
    emptyQuery,
    sortOptions(),
    update,
  );
  const chips = listFilterChips(groups, query, (key, values) => update({ [key]: values }));
  const columns = miscellaneousTableColumns();
  return (
    <ListPage
      layout={layout}
      title={title()}
      tabs={miscellaneousTabs({ items: data.items.length, utilities: data.utilities.length })}
      view={tab}
      onViewChange={(next) => void onSearchChange({ ...emptyQuery(), view: next })}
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
            title={m.filter_title({ title: presentation.label })}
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
        onClear={clearFilters}
      />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={result.rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={m.table_title({ title: presentation.label })}
        sorting={sorting}
        grid={presentation.grid}
        renderCard={(row) => (
          <ItemDisplayCard item={row} imageSize={tab === "utilities" ? "compact" : "default"} />
        )}
        empty={<ListEmpty title={presentation.label} onClear={items.length ? clear : undefined} />}
      />
    </ListPage>
  );
}

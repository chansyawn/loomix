import { layouts, type ListLayout } from "@/features/wiki-pages/list-page/layout";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import type { CardSize, GridLayout } from "@/features/wiki-pages/list-page/grid-layout";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls, type ListSort } from "@/features/wiki-pages/list-page/sort";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { useLayoutControls } from "@/features/wiki-pages/list-page/use-list-layout";
import { listFilterChips } from "./filters/filter-chips";
import { FilterPanel, type FilterGroup } from "./filters/filter-panel";

export type ListPresentation<View extends string> = {
  title: string;
  tabs: PageTab<View>[];
  searchLabel: string;
  options: Record<string, string>;
  grid: GridLayout;
  virtualCardSize?: CardSize;
  card: ReactNode;
};

export function OmnidexList<
  View extends string,
  Key extends string,
  Query extends { q: string; sort: ListSort } & Record<Key, string[]>,
  Row extends { id: number },
>({
  presentation,
  search,
  onSearchChange,
  emptyQuery,
  hasEntries,
  result,
  columns,
  renderCard,
}: {
  presentation: ListPresentation<View>;
  search: Query & { view: View; layout?: ListLayout };
  onSearchChange: (
    update: (previous: Query & { view: View }) => Query & { view: View },
    replace?: boolean,
  ) => Promise<void>;
  emptyQuery: () => Query;
  hasEntries: boolean;
  result: { rows: Row[]; total: number; groups: FilterGroup<Key>[] };
  columns: ListColumn<Row>[];
  renderCard: (row: Row) => ReactNode;
}) {
  const layoutState = useLayoutControls(
    layouts.omnidex,
    search.layout,
    (patch, replace) => void onSearchChange((previous) => ({ ...previous, ...patch }), replace),
  );
  const { title, tabs, searchLabel, options, grid, virtualCardSize } = presentation;
  const { view } = search;
  const label = tabs.find((tab) => tab.value === view)!.label;
  const { groups, rows, total } = result;
  const { sort, sorting, clear, clearFilters } = listControls<Query>(
    search,
    emptyQuery,
    options,
    (patch) => void onSearchChange((previous) => ({ ...previous, ...patch })),
  );
  const onFilter = (key: Key, values: string[]) =>
    void onSearchChange((previous) => ({ ...previous, [key]: values }));
  const chips = listFilterChips(groups, search, onFilter);
  return (
    <ListPage
      title={title}
      layout={layoutState.layout}
      tabs={tabs}
      view={view}
      onViewChange={(next) =>
        void onSearchChange(() => ({ ...emptyQuery(), view: next, layout: search.layout }))
      }
    >
      <ListToolbar
        summary={{ total, chips, onClear: clearFilters }}
        title={title}
        searchLabel={searchLabel}
        query={search.q}
        onQueryChange={(q, replace) =>
          void onSearchChange((previous) => ({ ...previous, q }), replace)
        }
        sort={sort}
        {...layoutState}
        filters={
          <FilterPanel
            title={m.filter_title({ title: label })}
            groups={groups}
            query={search}
            total={total}
            selectedCount={chips.length}
            onFilter={onFilter}
            onClear={clearFilters}
          />
        }
      />
      <ListResults
        layout={layoutState.layout}
        resultKey={JSON.stringify([layoutState.layout, search])}
        rows={rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={m.table_title({ title: label })}
        sorting={sorting}
        grid={grid}
        virtualCardSize={virtualCardSize}
        renderCard={renderCard}
        empty={<ListEmpty title={label} onClear={hasEntries ? clear : undefined} />}
      />
    </ListPage>
  );
}

import type { ListLayout, ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import type { FilterChip } from "@/features/wiki-pages/list-page/filter-summary";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import type { CardSize, GridLayout } from "@/features/wiki-pages/list-page/grid-layout";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls, type ListSort } from "@/features/wiki-pages/list-page/sort";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { listFilterChips } from "./filters/filter-chips";
import { FilterPanel, type FilterGroup } from "./filters/filter-panel";

type Presentation = {
  title: string;
  searchLabel: string;
  options: Record<string, string>;
  grid: GridLayout;
  virtualCardSize?: CardSize;
};

export type ListPresentation<View extends string> = Presentation & {
  tabs: PageTab<View>[];
  card: ReactNode;
};

type FilterQuery<Key extends string> = { q: string; sort: ListSort } & Record<Key, string[]>;

type ResultsProps<Key extends string, Query, Row> = {
  emptyQuery: () => Query;
  hasEntries: boolean;
  result: { query: Query; rows: Row[]; total: number; groups: FilterGroup<Key>[] };
  columns: ListColumn<Row>[];
  renderCard: (row: Row) => ReactNode;
};

export function OmnidexList<
  View extends string,
  Key extends string,
  Query extends FilterQuery<Key>,
  Row extends { id: number },
>({
  presentation,
  search: { view, layout },
  onSearchChange,
  ...results
}: ResultsProps<Key, Query, Row> & {
  presentation: ListPresentation<View>;
  search: { view: View; layout: ListLayout };
  onSearchChange: ListSearchChange<Query & { view: View; layout: ListLayout }>;
}) {
  const { title, tabs } = presentation;
  return (
    <ListPage
      title={title}
      layout={layout}
      tabs={tabs}
      view={view}
      onViewChange={(next) => void onSearchChange({ ...results.emptyQuery(), view: next, layout })}
    >
      <OmnidexResults
        {...results}
        presentation={presentation}
        label={tabs.find((tab) => tab.value === view)!.label}
        layout={layout}
        onChange={(next, replace) => void onSearchChange({ ...next, view }, replace)}
      />
    </ListPage>
  );
}

export function OmnidexResults<
  Key extends string,
  Query extends FilterQuery<Key>,
  Row extends { id: number },
>({
  presentation: { title, searchLabel, options, grid, virtualCardSize },
  label,
  layout,
  onChange,
  emptyQuery,
  hasEntries,
  result: { query, groups, rows, total },
  columns,
  renderCard,
  extraFilters,
  renderGroupControls,
  emptyTitle = label,
  filterTitle = m.filter_title({ title: label }),
  tableLabel = m.table_title({ title: label }),
}: ResultsProps<Key, Query, Row> & {
  presentation: Presentation;
  label: string;
  layout: ListLayout;
  onChange: (next: Query & { layout: ListLayout }, replace?: boolean) => void;
  extraFilters?: { fields: ReactNode; chips: FilterChip[] };
  renderGroupControls?: (group: FilterGroup<Key>) => ReactNode;
  emptyTitle?: string;
  filterTitle?: string;
  tableLabel?: string;
}) {
  const update = (next: Query, replace?: boolean) => onChange({ ...next, layout }, replace);
  const { sort, sorting, clear, clearFilters } = listControls(query, emptyQuery, options, update);
  const onFilter = (key: Key, values: string[]) => update({ ...query, [key]: values });
  const chips = listFilterChips(groups, query, onFilter);
  if (extraFilters) chips.push(...extraFilters.chips);
  return (
    <>
      <ListToolbar
        summary={{ total, chips, onClear: clearFilters }}
        title={title}
        searchLabel={searchLabel}
        query={query.q}
        onQueryChange={(q, replace) => update({ ...query, q }, replace)}
        sort={sort}
        layout={layout}
        onLayoutChange={(next) => onChange({ ...query, layout: next })}
        filters={
          <FilterPanel
            title={filterTitle}
            groups={groups}
            query={query}
            total={total}
            selectedCount={chips.length}
            onFilter={onFilter}
            onClear={clearFilters}
            renderGroupControls={renderGroupControls}
          >
            {extraFilters?.fields}
          </FilterPanel>
        }
      />
      <ListResults
        layout={layout}
        resultKey={JSON.stringify({ ...query, layout })}
        rows={rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={tableLabel}
        sorting={sorting}
        grid={grid}
        virtualCardSize={virtualCardSize}
        renderCard={renderCard}
        empty={<ListEmpty title={emptyTitle} onClear={hasEntries ? clear : undefined} />}
      />
    </>
  );
}

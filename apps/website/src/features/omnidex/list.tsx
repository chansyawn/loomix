import type { ListLayout, ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { ScrollStrip } from "@/ui/components/scroll-strip";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import type { FilterChip } from "@/features/wiki-pages/list-page/filter-summary";
import type { PageTab } from "@/features/wiki-pages/page-tabs";
import type { CardSize, GridLayout } from "@/features/wiki-pages/list-page/grid-layout";
import type { GuideTarget } from "@/features/handbook/guide-pages";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls, type ListSort } from "@/features/wiki-pages/list-page/sort";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { listFilterChips } from "./filters/filter-chips";
import { missingSortField } from "./display/display-values";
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

type FilterQuery<Key extends string> = {
  q: string;
  sort: ListSort;
  themeSeasons?: string[];
} & Record<Key, string[]>;

type ResultsProps<Key extends string, Query, Row> = {
  emptyQuery: () => Query;
  hasEntries: boolean;
  result: { query: Query; rows: Row[]; total: number; groups: FilterGroup<Key>[] };
  columns: ListColumn<Row>[];
  renderCard: (row: Row, sort: ListSort) => ReactNode;
  quickFilter?: Key;
};

export function OmnidexList<
  View extends string,
  Key extends string,
  Query extends FilterQuery<Key>,
  Row extends { id: number },
>({
  presentation,
  guides,
  search: { view, layout },
  onSearchChange,
  ...results
}: ResultsProps<Key, Query, Row> & {
  presentation: ListPresentation<View>;
  guides?: readonly GuideTarget[];
  search: { view: View; layout: ListLayout };
  onSearchChange: ListSearchChange<Query & { view: View; layout: ListLayout }>;
}) {
  const { title, tabs } = presentation;
  const { themeSeasons } = results.result.query;
  return (
    <ListPage
      title={title}
      layout={layout}
      tabs={tabs}
      view={view}
      onViewChange={(next) =>
        void onSearchChange({ ...results.emptyQuery(), themeSeasons, view: next, layout })
      }
    >
      {guides && <GuideDialog header pages={guides} />}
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
  quickFilter,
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
  const missingField = layout === "grid" && missingSortField(rows, columns, query.sort);
  const onFilter = (key: Key, values: string[]) => update({ ...query, [key]: values });
  const chips = listFilterChips(groups, query, onFilter);
  if (extraFilters) chips.push(...extraFilters.chips);
  const quick = groups.find((group) => group.key === quickFilter && !group.tree);
  function panel(visible?: FilterGroup<Key>) {
    return (
      <FilterPanel
        title={filterTitle}
        groups={visible ? groups.filter((group) => group !== visible) : groups}
        query={query}
        total={total}
        selectedCount={chips.length - (visible ? query[visible.key].length : 0)}
        onFilter={onFilter}
        onClear={
          visible
            ? () =>
                update({
                  ...emptyQuery(),
                  q: query.q,
                  sort: query.sort,
                  [visible.key]: query[visible.key],
                })
            : clearFilters
        }
        renderGroupControls={renderGroupControls}
      >
        {extraFilters?.fields}
      </FilterPanel>
    );
  }
  return (
    <>
      <ListToolbar
        summary={{
          total,
          chips,
          onClear: clearFilters,
          note: missingField
            ? m.filter_chip({ group: options[missingField]!, value: m.missing() })
            : undefined,
        }}
        title={title}
        searchLabel={searchLabel}
        query={query.q}
        onQueryChange={(q, replace) => update({ ...query, q }, replace)}
        sort={sort}
        layout={layout}
        onLayoutChange={(next) => onChange({ ...query, layout: next })}
        filters={
          quick ? (
            <>
              <div className="contents @5xl/toolbar:hidden">{panel()}</div>
              <div className="flex min-w-0 items-center gap-2 @max-5xl/toolbar:hidden">
                <ScrollStrip label={quick.label} className="min-w-0">
                  <ToggleGroup
                    multiple
                    aria-label={quick.label}
                    value={query[quick.key]}
                    onValueChange={(values) => onFilter(quick.key, values)}
                  >
                    {quick.options.map(({ value, label, disabled, count }) => (
                      <ToggleGroupItem
                        key={value}
                        value={value}
                        disabled={disabled && !query[quick.key].includes(value)}
                      >
                        {label}
                        <FilterCount count={count} />
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </ScrollStrip>
                {panel(quick)}
              </div>
            </>
          ) : (
            panel()
          )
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
        renderCard={(row) => renderCard(row, missingField ? "original" : query.sort)}
        empty={<ListEmpty title={emptyTitle} onClear={hasEntries ? clear : undefined} />}
      />
    </>
  );
}

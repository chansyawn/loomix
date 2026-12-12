import { m } from "@/paraglide/messages.js";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { ListResultsSummary } from "@/features/wiki-pages/list-page/results-summary";
import { listFilterChips } from "@/features/omnidex/filter-chips";
import { FilterPanel } from "@/features/omnidex/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { recordTableSorting } from "@/features/omnidex/sort";
import type { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import type { DishesTab } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { DishSeriesCard } from "./dishes-card";
import { dishCardAttributes } from "./presentation";
import { queryDishes } from "./query";
import { emptyQuery, sortOptions, updateViewQuery } from "./search";
import type { DishesSearch, DishView, FilterKey, ViewQuery } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { dishesTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

type SearchUpdate = DishesSearch | ((previous: DishesSearch) => DishesSearch);

export function DishResults({
  data,
  search,
  layoutState,
  onSearchChange,
}: {
  data: DishesTab<DishView>;
  search: DishesSearch;
  layoutState: ReturnType<typeof useListLayout>;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const { view } = data;
  const { layout } = layoutState;
  const presentation = listPresentation(view);
  const { rows, total, groups, query } = queryDishes(data, search[view]);
  const resultKey = JSON.stringify([view, layout, query]);
  const update = (patch: Partial<ViewQuery>, replace = false) =>
    void onSearchChange((previous) => updateViewQuery(previous, patch), replace);
  const clear = () =>
    void onSearchChange((previous) => ({ ...previous, [previous.view]: emptyQuery() }));
  const filter = (key: FilterKey, values: string[]) => update({ [key]: values });
  const chips = listFilterChips(groups, query, filter, {
    value: query.q,
    clear: () => update({ q: "" }),
  });
  const columns = dishesTableColumns(view, view === "items" ? data.series : undefined);
  return (
    <>
      <ListToolbar
        title={title()}
        searchLabel={presentation.searchLabel}
        placeholder={presentation.placeholder}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={{ value: query.sort, options: sortOptions(), onChange: (sort) => update({ sort }) }}
        {...layoutState}
        filters={
          <FilterPanel
            title={m.filter_title({ title: title() })}
            groups={groups}
            query={query}
            total={total}
            onFilter={filter}
            onClear={clear}
          />
        }
      />
      <ListResultsSummary total={total} unit={presentation.unit} chips={chips} onClear={clear} />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={m.table_title({ title: title() })}
        sorting={recordTableSorting(query.sort, (sort) => update({ sort }))}
        grid={presentation.grid}
        virtualCardSize={presentation.virtualCardSize}
        renderCard={(row) =>
          "difficulty" in row ? (
            <ItemDisplayCard item={row} subtitle={dishCardAttributes(row)} />
          ) : (
            <DishSeriesCard series={row} />
          )
        }
        empty={
          <ListEmpty
            title={view === "items" ? m.nav_dishes() : m.dish_series()}
            onClear={data.rows.length ? clear : undefined}
          />
        }
      />
    </>
  );
}

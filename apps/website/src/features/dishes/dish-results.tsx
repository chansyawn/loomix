import { FieldGroup, Field, FieldLabel, FieldSet, FieldLegend } from "@/ui/components/field";
import { Input } from "@/ui/components/input";
import { m } from "@/paraglide/messages.js";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { listFilterChips } from "@/features/omnidex/filters/filter-chips";
import { FilterPanel } from "@/features/omnidex/filters/filter-panel";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/wiki-pages/list-page/sort";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import { loadDishes, type DishesTab } from "./data";
import { indexCollectionMembers } from "@/features/omnidex/data/membership";
import { useResource } from "@/features/resources/use-resource";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { DishSeriesCard } from "./card";
import { dishCardAttributes } from "./presentation";
import { queryDishes } from "./query";
import { emptyQuery, sortOptions } from "./search";
import type { DishesSearch, DishView, FilterKey } from "./search";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { dishesTableColumns } from "./table-columns";
import { title, listPresentation } from "./list-presentation";

async function loadDishMembers() {
  const { data } = await loadDishes("items");
  return indexCollectionMembers(data.series, (group) => group.dishIds, data.rows);
}

export function DishResults({
  data,
  search,
  onSearchChange,
}: {
  data: DishesTab<DishView>;
  search: DishesSearch;
  onSearchChange: ListSearchChange<DishesSearch>;
}) {
  const { view } = data;
  const { layout } = search;
  const presentation = listPresentation(view);
  const { rows, total, groups, query } = queryDishes(data, search);
  const update = (patch: Partial<DishesSearch>, replace?: boolean) =>
    void onSearchChange({ ...query, view, layout, ...patch }, replace);
  const resultKey = JSON.stringify(query);
  const { sort, sorting, clear, clearFilters } = listControls(
    query,
    emptyQuery,
    sortOptions(view),
    update,
  );
  const filter = (key: FilterKey, values: string[]) => update({ [key]: values });
  const chips = listFilterChips(groups, query, filter);
  const bounds = [
    ["minStrength", m.minimum(), "≥"],
    ["maxStrength", m.maximum(), "≤"],
  ] as const;
  const activeBounds = bounds.filter(([key]) => query[key] !== null);
  for (const [key, , symbol] of activeBounds)
    chips.push({
      key,
      label: m.filter_chip({ group: m.strength(), value: `${symbol} ${query[key]}` }),
      remove: () => update({ [key]: null }),
    });
  const members = useResource(
    view === "series" && layout === "table" ? loadDishMembers : undefined,
  );
  const columns = dishesTableColumns(view, view === "items" ? data.series : undefined, members);
  return (
    <>
      <ListToolbar
        summary={{ total, chips, onClear: clearFilters }}
        title={title()}
        searchLabel={presentation.searchLabel}
        query={query.q}
        onQueryChange={(q, replace) => update({ q }, replace)}
        sort={sort}
        layout={layout}
        onLayoutChange={(layout) => update({ layout })}
        filters={
          <FilterPanel
            title={m.filter_title({ title: title() })}
            groups={groups}
            query={query}
            total={total}
            onFilter={filter}
            selectedCount={chips.length}
            onClear={clearFilters}
          >
            {view === "items" && (
              <FieldSet className="mb-4">
                <FieldLegend>{m.strength()}</FieldLegend>
                <FieldGroup className="grid grid-cols-2">
                  {bounds.map(([key, label]) => (
                    <Field key={key}>
                      <FieldLabel htmlFor={key}>{label}</FieldLabel>
                      <Input
                        id={key}
                        type="number"
                        min={0}
                        step={1}
                        value={query[key] ?? ""}
                        onChange={(event) => {
                          const value = event.currentTarget.valueAsNumber;
                          if (
                            event.currentTarget.value === "" ||
                            (Number.isSafeInteger(value) && value >= 0)
                          )
                            update({ [key]: Number.isNaN(value) ? null : value }, true);
                        }}
                      />
                    </Field>
                  ))}
                </FieldGroup>
              </FieldSet>
            )}
          </FilterPanel>
        }
      />
      <ListResults
        layout={layout}
        resultKey={resultKey}
        rows={rows}
        columns={columns}
        getRowId={(row) => String(row.id)}
        label={m.table_title({ title: title() })}
        sorting={sorting}
        grid={presentation.grid}
        virtualCardSize={presentation.virtualCardSize}
        renderCard={(row) =>
          "difficulty" in row ? (
            <ItemDisplayCard
              item={row}
              subtitle={dishCardAttributes(row, query.sort.startsWith("difficulty-"))}
            />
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

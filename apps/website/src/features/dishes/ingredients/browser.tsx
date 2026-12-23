import { m } from "@/paraglide/messages.js";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { listFilterChips } from "@/features/omnidex/filters/filter-chips";
import { FilterPanel } from "@/features/omnidex/filters/filter-panel";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { ListResults } from "@/features/wiki-pages/list-page/results";
import { listControls } from "@/features/wiki-pages/list-page/sort";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { IngredientBrowseData } from "./model";
import { ingredientFilterGroups, queryIngredients } from "./query";
import { emptyIngredientsQuery, ingredientSortOptions } from "./search";
import type { IngredientsQuery } from "./search";
import type { DishesSearch } from "../search";
import type { IngredientTagGroupKey } from "./tag-filter-policy";
import { IngredientCard } from "./cards";
import { ingredientListPresentation } from "./list-presentation";
import { ingredientTableColumns } from "./table-columns";

export function IngredientsBrowser({
  data,
  search,
  onSearchChange,
}: {
  data: IngredientBrowseData;
  search: DishesSearch;
  onSearchChange: ListSearchChange<DishesSearch>;
}) {
  const result = queryIngredients(data, search);
  const query = { ...search, ...result.selection };
  const onQueryChange = (patch: Partial<DishesSearch>, replace?: boolean) =>
    void onSearchChange({ ...query, ...patch }, replace);
  const groups = ingredientFilterGroups(data, result.counts);
  const { sort, sorting, clear, clearFilters } = listControls(
    query,
    emptyIngredientsQuery,
    ingredientSortOptions(),
    onQueryChange,
  );
  const filter = (key: IngredientTagGroupKey, values: string[]) =>
    onQueryChange({ [key]: values } as Partial<IngredientsQuery>);
  const chips = listFilterChips(groups, query, filter);
  return (
    <>
      <ListToolbar
        summary={{ total: result.items.length, chips, onClear: clearFilters }}
        {...ingredientListPresentation.toolbar}
        query={query.q}
        onQueryChange={(q, replace) => onQueryChange({ q }, replace)}
        sort={sort}
        layout={query.layout}
        onLayoutChange={(layout) => onQueryChange({ layout })}
        filters={
          <FilterPanel
            title={m.filter_ingredients()}
            groups={groups}
            query={query}
            total={result.items.length}
            selectedCount={chips.length}
            onFilter={filter}
            onClear={clearFilters}
          />
        }
      />
      <ListResults
        layout={query.layout}
        resultKey={JSON.stringify(query)}
        rows={result.items}
        columns={ingredientTableColumns(data)}
        getRowId={(item) => String(item.id)}
        label={m.ingredient_table()}
        sorting={sorting}
        grid={ingredientListPresentation.grid}
        virtualCardSize={ingredientListPresentation.virtualCardSize}
        renderCard={(item) => (
          <IngredientCard
            showCountFirst={query.sort.startsWith("recipes-")}
            item={item}
            data={data}
          />
        )}
        empty={
          <ListEmpty title={m.ingredients()} onClear={data.itemsById.size ? clear : undefined} />
        }
      />
    </>
  );
}

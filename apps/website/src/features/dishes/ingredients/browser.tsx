import { m } from "@/paraglide/messages.js";
import { OmnidexResults } from "@/features/omnidex/list";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { DishesSearch } from "../search";
import { IngredientCard } from "./cards";
import { listPresentation } from "../list-presentation";
import type { IngredientBrowseData } from "./model";
import { ingredientFilterGroups, queryIngredients } from "./query";
import { emptyIngredientsQuery, type IngredientsQuery } from "./search";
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
  const { items, selection, counts } = queryIngredients(data, search);
  const query: IngredientsQuery = { q: search.q, sort: search.sort, ...selection };
  return (
    <OmnidexResults
      presentation={listPresentation("ingredients")}
      label={m.ingredients()}
      tableLabel={m.ingredient_table()}
      filterTitle={m.filter_ingredients()}
      layout={search.layout}
      onChange={(next, replace) => void onSearchChange({ ...search, ...next }, replace)}
      emptyQuery={emptyIngredientsQuery}
      hasEntries={data.itemsById.size > 0}
      result={{
        query,
        rows: items,
        total: items.length,
        groups: ingredientFilterGroups(data, counts),
      }}
      columns={ingredientTableColumns(data)}
      renderCard={(item) => (
        <IngredientCard
          showCountFirst={query.sort.startsWith("recipes-")}
          item={item}
          data={data}
        />
      )}
    />
  );
}

import { m } from "@/paraglide/messages.js";
import { OmnidexResults } from "@/features/omnidex/list";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";
import type { DishesSearch } from "../search";
import { IngredientCard } from "./cards";
import { listPresentation } from "../list-presentation";
import type { IngredientBrowseData } from "./model";
import { queryIngredients } from "./query";
import { emptyIngredientsQuery } from "./search";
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
  const { items, query, groups } = queryIngredients(data, search);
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
      result={{ query, rows: items, total: items.length, groups }}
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

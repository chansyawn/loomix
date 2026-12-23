import { restoreIngredientBrowse } from "./ingredients/model";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { IngredientsBrowser } from "./ingredients/browser";
import type { DishesTab } from "./data";
import { emptyQuery, type DishesSearch } from "./search";
import { DishResults } from "./dish-results";
import { title, tabs } from "./list-presentation";

type SearchUpdate = DishesSearch | ((previous: DishesSearch) => DishesSearch);

export function DishesPage({
  data,
  search,
  onSearchChange,
}: {
  data: DishesTab;
  search: DishesSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const update = (patch: Partial<DishesSearch>, replace?: boolean) =>
    void onSearchChange((previous) => ({ ...previous, ...patch }), replace);
  return (
    <ListPage
      layout={search.layout}
      title={title()}
      tabs={tabs()}
      view={data.view}
      onViewChange={(view) => void onSearchChange({ ...emptyQuery(), view, layout: search.layout })}
    >
      {data.view === "ingredients" ? (
        <IngredientsBrowser
          data={restoreIngredientBrowse(data)}
          query={search}
          onQueryChange={update}
        />
      ) : (
        <DishResults data={data} search={search} onQueryChange={update} />
      )}
    </ListPage>
  );
}

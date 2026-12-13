import { restoreIngredientBrowse } from "./ingredients/model";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { IngredientsBrowser } from "./ingredients/browser";
import type { DishesTab } from "./data";
import type { DishesSearch } from "./search";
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
  const layoutState = useListLayout(
    search.layout,
    (layout) => void onSearchChange((previous) => ({ ...previous, layout })),
  );
  return (
    <ListPage
      layout={layoutState.layout}
      title={title()}
      tabs={tabs().map((tab) => ({ ...tab, count: data.viewCounts[tab.value] }))}
      view={data.view}
      onViewChange={(view) => void onSearchChange((previous) => ({ ...previous, view }))}
    >
      {data.view === "ingredients" ? (
        <IngredientsBrowser
          data={restoreIngredientBrowse(data)}
          query={search.ingredients}
          layoutState={layoutState}
          onQueryChange={(patch, replace) =>
            void onSearchChange(
              (previous) => ({ ...previous, ingredients: { ...previous.ingredients, ...patch } }),
              replace,
            )
          }
        />
      ) : (
        <DishResults
          data={data}
          search={search}
          layoutState={layoutState}
          onSearchChange={onSearchChange}
        />
      )}
    </ListPage>
  );
}

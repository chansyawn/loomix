import { layouts } from "@/features/wiki-pages/list-page/layout";
import { restoreIngredientBrowse } from "./ingredients/model";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { useLayoutControls } from "@/features/wiki-pages/list-page/use-list-layout";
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
  const layoutState = useLayoutControls(
    layouts.omnidex,
    search.layout,
    (patch, replace) => void onSearchChange((previous) => ({ ...previous, ...patch }), replace),
  );
  return (
    <ListPage
      layout={layoutState.layout}
      title={title()}
      tabs={tabs().map((tab) => ({ ...tab, count: data.viewCounts[tab.value] }))}
      view={data.view}
      onViewChange={(view) => void onSearchChange({ ...emptyQuery(), view, layout: search.layout })}
    >
      {data.view === "ingredients" ? (
        <IngredientsBrowser
          data={restoreIngredientBrowse(data)}
          query={search}
          layoutState={layoutState}
          onQueryChange={(patch, replace) =>
            void onSearchChange((previous) => ({ ...previous, ...patch }), replace)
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

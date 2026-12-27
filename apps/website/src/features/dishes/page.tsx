import { restoreIngredientBrowse } from "./ingredients/model";
import { guidePages } from "@/features/handbook/guide-pages";
import { HandbookPopover } from "@/features/handbook/handbook-popover";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { IngredientsBrowser } from "./ingredients/browser";
import type { DishesTab } from "./data";
import { emptyQuery, type DishesSearch } from "./search";
import { DishResults } from "./dish-results";
import { title, tabs } from "./list-presentation";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";

export function DishesPage({
  data,
  search,
  onSearchChange,
}: {
  data: DishesTab;
  search: DishesSearch;
  onSearchChange: ListSearchChange<DishesSearch>;
}) {
  return (
    <ListPage
      layout={search.layout}
      title={title()}
      tabs={tabs()}
      view={data.view}
      onViewChange={(view) => void onSearchChange({ ...emptyQuery(), view, layout: search.layout })}
    >
      <HandbookPopover
        header
        pages={
          data.view === "ingredients"
            ? [guidePages.freeCooking, guidePages.dishQuality]
            : [
                guidePages.cooking,
                guidePages.cookbook,
                guidePages.freeCooking,
                guidePages.proficiency,
                guidePages.dishQuality,
              ]
        }
      />
      {data.view === "ingredients" ? (
        <IngredientsBrowser
          data={restoreIngredientBrowse(data)}
          search={search}
          onSearchChange={onSearchChange}
        />
      ) : (
        <DishResults data={data} search={search} onSearchChange={onSearchChange} />
      )}
    </ListPage>
  );
}

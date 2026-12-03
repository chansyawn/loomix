import { useRouter, useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterKeys, dishesSearchSchema, sortOptions } from "./search";
import { dishesTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";
import { ingredientListPresentation } from "../ingredients/list-presentation";
import { ingredientSortOptions } from "../ingredients/search";
import { ingredientTableColumns } from "../ingredients/table-columns";
import { listSortSelection } from "../sort";

export function DishesLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = dishesSearchSchema.parse(raw);
  const { layout } = useListLayout(search.layout);
  if (search.view === "ingredients") {
    const columns = ingredientTableColumns();
    return (
      <ListLoading
        selectedFilters={[
          ...search.ingredients.ingredientCategories,
          ...search.ingredients.ingredientColors,
          ...search.ingredients.ingredientQualities,
        ]}
        title={title}
        tabs={tabs}
        view={search.view}
        {...ingredientListPresentation}
        columns={columns}
        toolbar={{
          ...ingredientListPresentation.toolbar,
          layout,
          query: search.ingredients.q,
          sort: listSortSelection(search.ingredients.sort, ingredientSortOptions, columns),
        }}
      />
    );
  }
  const query = search[search.view];
  const presentation = listPresentation(search.view);
  const columns = dishesTableColumns(search.view);
  return (
    <ListLoading
      selectedFilters={filterKeys.flatMap((key) => query[key])}
      tabs={tabs}
      view={search.view}
      {...presentation}
      columns={columns}
      toolbar={{
        title,
        layout,
        searchLabel: presentation.searchLabel,
        placeholder: presentation.placeholder,
        query: query.q,
        sort: listSortSelection(query.sort, sortOptions, columns),
      }}
    />
  );
}

export function DishesLoadError({ onRetry }: { onRetry: () => void }) {
  return <ListLoadError title={`${title}图鉴暂时无法加载`} onRetry={onRetry} />;
}

export function DishesDetailError() {
  const router = useRouter();
  return <DishesLoadError onRetry={() => void router.invalidate()} />;
}

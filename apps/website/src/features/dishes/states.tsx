import { m } from "@/paraglide/messages.js";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterKeys, dishesSearchSchema, sortOptions } from "./search";
import { dishesTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";
import { ingredientListPresentation } from "./ingredients/list-presentation";
import { ingredientSortOptions } from "./ingredients/search";
import { ingredientTableColumns } from "./ingredients/table-columns";

export function DishesLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = dishesSearchSchema.parse(raw);
  const { layout } = useListLayout(search.layout);
  if (search.view === "ingredients")
    return (
      <ListLoading
        selectedFilters={[
          ...search.ingredients.ingredientCategories,
          ...search.ingredients.ingredientColors,
          ...search.ingredients.ingredientQualities,
        ]}
        title={title()}
        tabs={tabs()}
        view={search.view}
        {...ingredientListPresentation}
        columns={ingredientTableColumns()}
        toolbar={{
          ...ingredientListPresentation.toolbar,
          layout,
          query: search.ingredients.q,
          sort: { value: search.ingredients.sort, options: ingredientSortOptions() },
        }}
      />
    );
  const query = search[search.view];
  const presentation = listPresentation(search.view);
  return (
    <ListLoading
      selectedFilters={[
        ...filterKeys.flatMap((key) => query[key]),
        ...[query.minStrength, query.maxStrength].filter((value) => value !== null).map(String),
      ]}
      tabs={tabs()}
      view={search.view}
      {...presentation}
      columns={dishesTableColumns(search.view)}
      toolbar={{
        title: title(),
        layout,
        searchLabel: presentation.searchLabel,
        placeholder: presentation.placeholder,
        query: query.q,
        sort: { value: query.sort, options: sortOptions(search.view) },
      }}
    />
  );
}

export function DishesLoadError({ onRetry }: { onRetry: () => void }) {
  return <ListLoadError title={m.list_load_error({ title: title() })} onRetry={onRetry} />;
}

export function DishesDetailError() {
  const router = useRouter();
  return <DishesLoadError onRetry={() => void router.invalidate()} />;
}

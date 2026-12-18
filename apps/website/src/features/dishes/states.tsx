import { layouts } from "@/features/wiki-pages/list-page/layout";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterKeys, dishesSearchSchema, sortOptions } from "./search";
import { dishesTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";
import { ingredientListPresentation } from "./ingredients/list-presentation";
import { ingredientSortOptions } from "./ingredients/search";
import { ingredientTableColumns } from "./ingredients/table-columns";

export function DishesLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = dishesSearchSchema.parse(raw);
  const layout = useLayoutValue(layouts.omnidex, search.layout);
  if (search.view === "ingredients")
    return (
      <ListLoading
        selectedFilters={[
          ...search.ingredientCategories,
          ...search.ingredientColors,
          ...search.ingredientQualities,
        ]}
        title={title()}
        tabs={tabs()}
        view={search.view}
        {...ingredientListPresentation}
        columns={ingredientTableColumns()}
        toolbar={{
          ...ingredientListPresentation.toolbar,
          layout,
          query: search.q,
          sort: { value: search.sort, options: ingredientSortOptions() },
        }}
      />
    );
  const presentation = listPresentation(search.view);
  return (
    <ListLoading
      selectedFilters={[
        ...filterKeys.flatMap((key) => search[key]),
        ...[search.minStrength, search.maxStrength].filter((value) => value !== null).map(String),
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
        query: search.q,
        sort: { value: search.sort, options: sortOptions(search.view) },
      }}
    />
  );
}

export function DishesLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}

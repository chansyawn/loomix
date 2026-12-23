import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { selectedFilterCount } from "@/features/omnidex/filters/filter-types";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { filterKeys, dishesSearchSchema } from "./search";
import { dishesTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";
import { ingredientTableColumns } from "./ingredients/table-columns";

export function DishesLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = dishesSearchSchema.parse(raw);
  const { title: toolbarTitle, grid, card, searchLabel, options } = listPresentation(search.view);
  return (
    <ListLoading
      selectedCount={
        selectedFilterCount(search, filterKeys) +
        Number(search.minStrength !== null) +
        Number(search.maxStrength !== null)
      }
      title={title()}
      tabs={tabs()}
      view={search.view}
      grid={grid}
      card={card}
      columns={
        search.view === "ingredients" ? ingredientTableColumns() : dishesTableColumns(search.view)
      }
      toolbar={{
        title: toolbarTitle,
        layout: search.layout,
        searchLabel,
        query: search.q,
        sort: { value: search.sort, options },
      }}
    />
  );
}

export function DishesLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}

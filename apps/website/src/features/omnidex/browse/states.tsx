import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { catalogSearchSchema, filterKeys, sortOptions } from "./search";
import { catalogColumns, catalogListPresentation } from "./presentation";

export function CatalogLoading() {
  const raw = useRouterState({ select: (state) => state.location.search }),
    search = catalogSearchSchema.parse(raw),
    { layout } = useListLayout(search.layout);
  const { grid, card, toolbar } = catalogListPresentation();
  return (
    <ListLoading
      selectedFilters={filterKeys.flatMap((key) => search.items[key])}
      grid={grid}
      card={card}
      columns={catalogColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.items.q,
        sort: { value: search.items.sort, options: sortOptions() },
      }}
    />
  );
}

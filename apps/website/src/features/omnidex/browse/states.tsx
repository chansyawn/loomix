import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { omnidexSearchSchema, filterKeys, sortOptions } from "./search";
import { omnidexColumns, omnidexListPresentation } from "./presentation";

export function OmnidexLoading() {
  const raw = useRouterState({ select: (state) => state.location.search }),
    search = omnidexSearchSchema.parse(raw),
    { layout } = useListLayout(search.layout);
  const { grid, card, toolbar } = omnidexListPresentation();
  return (
    <ListLoading
      selectedFilters={filterKeys.flatMap((key) => search.items[key])}
      grid={grid}
      card={card}
      columns={omnidexColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.items.q,
        sort: { value: search.items.sort, options: sortOptions() },
      }}
    />
  );
}

import { layouts } from "@/features/wiki-pages/list-page/layout";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { omnidexSearchSchema, filterKeys, sortOptions } from "./search";
import { omnidexColumns, omnidexListPresentation } from "./presentation";

export function OmnidexLoading() {
  const raw = useRouterState({ select: (state) => state.location.search }),
    search = omnidexSearchSchema.parse(raw),
    layout = useLayoutValue(layouts.omnidex, search.layout);
  const { grid, card, toolbar } = omnidexListPresentation();
  return (
    <ListLoading
      selectedFilters={filterKeys.flatMap((key) => search[key])}
      grid={grid}
      card={card}
      columns={omnidexColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.q,
        sort: { value: search.sort, options: sortOptions() },
      }}
    />
  );
}
